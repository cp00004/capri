package com.capri.engine;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

// Stage 1 proof-of-life class. It runs on Capri's own in-process OpenJDK
// runtime (not ART) and writes a small report to the file passed as args[0].
public final class CapriProbe {
    public static void main(String[] args) throws Exception {
        StringBuilder sb = new StringBuilder();
        sb.append("CAPRI_PROBE_START\n");
        sb.append("java.version=").append(System.getProperty("java.version")).append('\n');
        sb.append("java.vendor=").append(System.getProperty("java.vendor")).append('\n');
        sb.append("java.home=").append(System.getProperty("java.home")).append('\n');
        sb.append("java.vm.name=").append(System.getProperty("java.vm.name")).append('\n');
        sb.append("os.name=").append(System.getProperty("os.name")).append('\n');
        sb.append("os.arch=").append(System.getProperty("os.arch")).append('\n');
        sb.append("user.home=").append(System.getProperty("user.home")).append('\n');
        sb.append("args=").append(Arrays.toString(args)).append('\n');

        List<String> list = new ArrayList<>();
        list.add("capri");
        list.add("java");
        list.add("engine");
        sb.append("collections=").append(String.join("-", list)).append('\n');

        if (args.length > 1) {
            Path scratch = new File(args[1]).toPath();
            Files.writeString(scratch, "written-by-capri-java\n", StandardCharsets.UTF_8);
            sb.append("scratch.read=").append(Files.readString(scratch, StandardCharsets.UTF_8).trim()).append('\n');
        }
        sb.append("CAPRI_PROBE_OK\n");

        System.out.print(sb);
        System.out.flush();
        if (args.length > 0) {
            try (Writer w = new OutputStreamWriter(new FileOutputStream(args[0]), StandardCharsets.UTF_8)) {
                w.write(sb.toString());
            }
        }
    }
}
