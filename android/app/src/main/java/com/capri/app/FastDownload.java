package com.capri.app;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicLongArray;

// Fast, resumable downloader for release assets (Capri APK and the Java
// engine). GitHub's asset CDN supports Range, so large files are pulled over
// several connections in parallel instead of one slow stream. Partial chunks
// are kept per version and resumed after a drop; a new version throws the old
// chunks away instead of stitching two different builds together.
final class FastDownload {
	interface Progress {
		void onProgress(long done, long total, boolean known);
	}

	private static final int CONNECT_TIMEOUT = 20_000;
	private static final int READ_TIMEOUT = 60_000;
	private static final int CONNECTIONS = 6;
	private static final long PARALLEL_MIN = 1_000_000L;

	private FastDownload() {}

	static void reset(File out) {
		deleteTree(stateDir(out));
		if (out != null && out.exists()) out.delete();
	}

	private static File stateDir(File out) {
		return new File(out.getParentFile(), out.getName() + ".parts");
	}

	private static void deleteTree(File f) {
		if (f == null || !f.exists()) return;
		if (f.isDirectory()) {
			File[] kids = f.listFiles();
			if (kids != null) for (File k : kids) deleteTree(k);
		}
		f.delete();
	}

	private static void writeMeta(File state, String tag, String url) {
		try {
			if (!state.exists()) state.mkdirs();
			try (FileOutputStream os = new FileOutputStream(new File(state, "meta"))) {
				os.write((String.valueOf(tag) + "\n" + String.valueOf(url)).getBytes("UTF-8"));
			}
		} catch (Exception err) {
			/* best effort */
		}
	}

	private static boolean metaMatches(File state, String tag, String url) {
		File m = new File(state, "meta");
		if (!m.exists()) return false;
		try {
			long len = Math.min(m.length(), 4096);
			byte[] b = new byte[(int) len];
			int off = 0;
			try (FileInputStream in = new FileInputStream(m)) {
				int r;
				while (off < b.length && (r = in.read(b, off, b.length - off)) > 0) off += r;
			}
			String text = new String(b, 0, off, "UTF-8");
			return text.equals(String.valueOf(tag) + "\n" + String.valueOf(url));
		} catch (Exception err) {
			return false;
		}
	}

	private static final class Probe {
		boolean ranges;
		long total;
		String validator;
	}

	private static long parseTotal(String contentRange) {
		if (contentRange == null) return 0;
		int slash = contentRange.lastIndexOf('/');
		if (slash < 0) return 0;
		try {
			return Long.parseLong(contentRange.substring(slash + 1).trim());
		} catch (Exception err) {
			return 0;
		}
	}

	private static long parseLen(String value) {
		try {
			return Long.parseLong(String.valueOf(value).trim());
		} catch (Exception err) {
			return 0;
		}
	}

	private static Probe probe(String url) {
		HttpURLConnection c = null;
		try {
			c = (HttpURLConnection) new URL(url).openConnection();
			c.setConnectTimeout(CONNECT_TIMEOUT);
			c.setReadTimeout(READ_TIMEOUT);
			c.setInstanceFollowRedirects(true);
			c.setRequestProperty("User-Agent", "Capri-Android");
			c.setRequestProperty("Accept-Encoding", "identity");
			c.setRequestProperty("Range", "bytes=0-0");
			int code = c.getResponseCode();
			if (code != 200 && code != 206) return null;
			Probe p = new Probe();
			p.total = parseTotal(c.getHeaderField("Content-Range"));
			p.ranges = code == 206 && p.total > 0;
			if (p.total <= 0) {
				long len = parseLen(c.getHeaderField("Content-Length"));
				if (code == 200 && len > 0) p.total = len;
			}
			p.validator = c.getHeaderField("ETag");
			if (p.validator == null || p.validator.isEmpty()) p.validator = c.getHeaderField("Last-Modified");
			if (p.validator == null || p.validator.isEmpty()) p.validator = String.valueOf(p.total);
			try (InputStream in = c.getInputStream()) {
				in.read();
			} catch (Exception err) {
				/* body is irrelevant for the probe */
			}
			return p;
		} catch (Exception err) {
			return null;
		} finally {
			if (c != null) c.disconnect();
		}
	}

	static boolean download(String url, File out, String tag, long wantSize, Progress progress) {
		File state = stateDir(out);
		Probe probe = probe(url);
		long total = probe != null && probe.total > 0 ? probe.total : Math.max(0, wantSize);
		String validator = probe != null ? String.valueOf(probe.validator) : "";
		String effectiveTag = String.valueOf(tag) + "|" + total + "|" + validator;
		if (!metaMatches(state, effectiveTag, url)) {
			deleteTree(state);
			if (out.exists()) out.delete();
			writeMeta(state, effectiveTag, url);
		}
		if (!state.exists()) state.mkdirs();
		if (total > 0 && out.exists() && out.length() == total) {
			if (progress != null) progress.onProgress(total, total, true);
			return true;
		}
		if (probe != null && probe.ranges && total > PARALLEL_MIN) {
			return parallel(url, out, state, total, progress);
		}
		return single(url, out, state, total, progress);
	}

	private static boolean parallel(String url, File out, File state, long total, Progress progress) {
		int count = (int) Math.min(CONNECTIONS, Math.max(1, total / 1_000_000L));
		long chunk = (total + count - 1) / count;
		final AtomicLongArray done = new AtomicLongArray(count);
		final AtomicLong lastNotify = new AtomicLong(0);
		final boolean[] failed = new boolean[count];
		List<Thread> threads = new ArrayList<>();
		for (int i = 0; i < count; i++) {
			final int idx = i;
			final long start = i * chunk;
			final long end = Math.min(total - 1, start + chunk - 1);
			Thread t = new Thread(() -> {
				failed[idx] = !fetchChunk(url, new File(state, "part" + idx), start, end,
						done, idx, total, progress, lastNotify);
			}, "capri-dl-" + i);
			threads.add(t);
			t.start();
		}
		for (Thread t : threads) {
			try {
				t.join();
			} catch (InterruptedException err) {
				Thread.currentThread().interrupt();
				return false;
			}
		}
		for (boolean f : failed) if (f) return false;
		try (FileOutputStream os = new FileOutputStream(out, false)) {
			byte[] buf = new byte[131_072];
			for (int i = 0; i < count; i++) {
				File part = new File(state, "part" + i);
				try (InputStream in = new BufferedInputStream(new FileInputStream(part), 131_072)) {
					int r;
					while ((r = in.read(buf)) > 0) os.write(buf, 0, r);
				}
			}
			os.flush();
			try { os.getFD().sync(); } catch (Exception err) { /* best effort */ }
		} catch (Exception err) {
			return false;
		}
		if (out.length() != total) return false;
		deleteTree(state);
		if (progress != null) progress.onProgress(total, total, true);
		return true;
	}

	private static boolean fetchChunk(String url, File part, long start, long end,
			AtomicLongArray done, int idx, long total, Progress progress, AtomicLong lastNotify) {
		long len = end - start + 1;
		for (int attempt = 0; attempt < 4; attempt++) {
			HttpURLConnection c = null;
			try {
				long have = part.exists() ? part.length() : 0;
				if (have > len) {
					part.delete();
					have = 0;
				}
				if (have == len) {
					done.set(idx, have);
					report(done, total, progress, lastNotify, true);
					return true;
				}
				done.set(idx, have);
				report(done, total, progress, lastNotify, false);
				c = (HttpURLConnection) new URL(url).openConnection();
				c.setConnectTimeout(CONNECT_TIMEOUT);
				c.setReadTimeout(READ_TIMEOUT);
				c.setInstanceFollowRedirects(true);
				c.setRequestProperty("User-Agent", "Capri-Android");
				c.setRequestProperty("Accept-Encoding", "identity");
				c.setRequestProperty("Range", "bytes=" + (start + have) + "-" + end);
				int code = c.getResponseCode();
				if (code != 206) throw new Exception("status " + code);
				try (InputStream in = new BufferedInputStream(c.getInputStream(), 131_072);
						FileOutputStream os = new FileOutputStream(part, true)) {
					byte[] buf = new byte[131_072];
					int n;
					while ((n = in.read(buf)) > 0) {
						os.write(buf, 0, n);
						have += n;
						done.set(idx, Math.min(have, len));
						report(done, total, progress, lastNotify, false);
					}
				}
				if (part.length() != len) throw new Exception("short chunk");
				done.set(idx, len);
				report(done, total, progress, lastNotify, true);
				return true;
			} catch (Exception err) {
				/* keep the partial chunk so the next attempt resumes it */
			} finally {
				if (c != null) c.disconnect();
			}
		}
		return false;
	}

	private static void report(AtomicLongArray done, long total, Progress progress,
			AtomicLong lastNotify, boolean force) {
		if (progress == null) return;
		long now = System.currentTimeMillis();
		long prev = lastNotify.get();
		if (!force && now - prev < 250) return;
		if (!force && !lastNotify.compareAndSet(prev, now)) return;
		if (force) lastNotify.set(now);
		long sum = 0;
		for (int i = 0; i < done.length(); i++) sum += done.get(i);
		progress.onProgress(Math.min(sum, total), total, true);
	}

	private static boolean single(String url, File out, File state, long want, Progress progress) {
		for (int attempt = 0; attempt < 4; attempt++) {
			HttpURLConnection c = null;
			try {
				long have = out.exists() ? out.length() : 0;
				if (want > 0 && have > want) {
					out.delete();
					have = 0;
				}
				if (want > 0 && have == want) {
					if (progress != null) progress.onProgress(have, have, true);
					return true;
				}
				c = (HttpURLConnection) new URL(url).openConnection();
				c.setConnectTimeout(CONNECT_TIMEOUT);
				c.setReadTimeout(READ_TIMEOUT);
				c.setInstanceFollowRedirects(true);
				c.setRequestProperty("User-Agent", "Capri-Android");
				c.setRequestProperty("Accept-Encoding", "identity");
				if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
				int code = c.getResponseCode();
				boolean resumed = code == 206 && have > 0;
				if (code != 200 && !resumed) throw new Exception("status " + code);
				if (!resumed) have = 0;
				long declared = parseLen(c.getHeaderField("Content-Length"));
				long target = want > 0 ? want : (declared > 0 ? have + declared : 0);
				long total = have;
				long lastNotify = 0;
				try (InputStream in = new BufferedInputStream(c.getInputStream(), 131_072);
						FileOutputStream os = new FileOutputStream(out, resumed)) {
					byte[] buf = new byte[131_072];
					int n;
					while ((n = in.read(buf)) > 0) {
						os.write(buf, 0, n);
						total += n;
						if (progress != null && System.currentTimeMillis() - lastNotify > 300) {
							lastNotify = System.currentTimeMillis();
							progress.onProgress(total, target > 0 ? target : total, target > 0);
						}
					}
					os.flush();
					try { os.getFD().sync(); } catch (Exception err) { /* best effort */ }
				}
				if (declared > 0 && total != have + declared) throw new Exception("truncated");
				if (want > 0 && total != want) throw new Exception("wrong size");
				if (progress != null) progress.onProgress(total, total, true);
				deleteTree(state);
				return true;
			} catch (Exception err) {
				/* keep the partial file so the next attempt resumes it */
			} finally {
				if (c != null) c.disconnect();
			}
		}
		return false;
	}
}
