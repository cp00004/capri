package com.capri.app;

import android.os.Handler;
import android.os.Looper;
import android.view.MotionEvent;

/**
 * Direct port of MojoLauncher / PojavLauncher's touch input model:
 *   - InGUIEventProcessor + TapDetector + PointerTracker + Scroller
 *   - InGameEventProcessor + LeftClickGesture + RightClickGesture
 *
 * No Capri-specific double-tap / custom jitter logic lives here. In a GUI
 * (ungrabbed) a normal tap clicks the tapped element; when the virtual mouse
 * touchpad is on, one finger moves the Mojo cursor arrow and a single tap
 * clicks wherever the arrow rests. In-game (grabbed) a drag rotates the camera
 * with Mojo's left/right click gestures.
 */
final class CapriMojoInput {
    interface Bridge {
        int dp(float value);
        int dpToPx(float value);
        boolean isGrabbing();
        boolean touchpadDisplayed();
        void sendCursorPosition(float x, float y);
        void applyMoveVector(float dx, float dy); // relative virtual cursor (GUI touchpad)
        void applyLookVector(float dx, float dy); // relative camera look (grabbed in-game)
        void sendMouseButton(int button, boolean down); // 0 = left, 1 = right
        void performClick(int button);                  // press + release at cursor
        void sendScroll(float horizontal, float vertical);
    }

    private static final int FINGER_SCROLL_THRESHOLD_DP = 6;
    private static final int FINGER_STILL_THRESHOLD_DP = 5;
    private static final int LEFT_CLICK_STILL_THRESHOLD_DP = 9;
    private static final int LONGPRESS_TRIGGER_MS = 300;
    private static final int RIGHT_CLICK_DELAY_MS = 150;
    private static final float MOUSE_SPEED = 1f;

    private interface TouchProcessor {
        public boolean processTouchEvent(MotionEvent event);
        public void prepareForSwitching();
    }

    private final Bridge bridge;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final TouchProcessor guiProcessor;
    private final TouchProcessor gameProcessor;
    private boolean lastGrabState = false;

    CapriMojoInput(Bridge bridge) {
        this.bridge = bridge;
        this.guiProcessor = new InGUIEventProcessor();
        this.gameProcessor = new InGameEventProcessor();
    }

    boolean processTouchEvent(MotionEvent event) {
        boolean grabbing = bridge.isGrabbing();
        if (grabbing != lastGrabState) {
            (lastGrabState ? guiProcessor : gameProcessor).prepareForSwitching();
            lastGrabState = grabbing;
        }
        return (grabbing ? gameProcessor : guiProcessor).processTouchEvent(event);
    }

    void cancelActiveGestures() {
        guiProcessor.prepareForSwitching();
        gameProcessor.prepareForSwitching();
    }

    // ----------------------------------------------------------- In-GUI mode
    private final class InGUIEventProcessor implements TouchProcessor {
        private final TapDetector singleTapDetector = new TapDetector(bridge.dpToPx(2500f));
        private final PointerTracker tracker = new PointerTracker();
        private final Scroller scroller = new Scroller(bridge.dp(FINGER_SCROLL_THRESHOLD_DP));
        private boolean mouseDown = false;
        private float startX = -1f, startY = -1f;

        public boolean processTouchEvent(MotionEvent event) {
            boolean singleTap = singleTapDetector.onTouchEvent(event);
            int action = event.getActionMasked();
            switch (action) {
                case MotionEvent.ACTION_DOWN:
                    tracker.startTracking(event);
                    if (!bridge.touchpadDisplayed()) {
                        bridge.sendCursorPosition(event.getX(), event.getY());
                        setMoveStart(event);
                    }
                    break;

                case MotionEvent.ACTION_MOVE: {
                    int pointerCount = event.getPointerCount();
                    int pointerIndex = tracker.trackEvent(event);
                    if (pointerCount == 1) {
                        float mainX = event.getX(pointerIndex);
                        float mainY = event.getY(pointerIndex);
                        if (bridge.touchpadDisplayed()) {
                            // Mojo touchpad: one-finger drag moves the virtual
                            // cursor by a relative vector (not absolute touch).
                            float[] vector = tracker.getMotionVector();
                            bridge.applyMoveVector(vector[0] * MOUSE_SPEED, vector[1] * MOUSE_SPEED);
                        } else {
                            // Mojo direct touch: cursor tracks the finger.
                            bridge.sendCursorPosition(mainX, mainY);
                            if (!mouseDown) {
                                if (!hasStartedMoving()) setMoveStart(event);
                                if (!isFingerStill(startX, startY, mainX, mainY,
                                        bridge.dp(FINGER_STILL_THRESHOLD_DP))) {
                                    enableMouse();
                                }
                            }
                        }
                    } else {
                        scroller.performScroll(tracker.getMotionVector());
                    }
                    break;
                }

                case MotionEvent.ACTION_CANCEL:
                case MotionEvent.ACTION_UP:
                    scroller.resetScrollOvershoot();
                    tracker.cancelTracking();
                    // Mojo's single-tap click: down+up within 300ms and <=50dp
                    // of slop. Works both in direct touch and on the touchpad.
                    if (singleTap && !mouseDown) bridge.performClick(0);
                    if (mouseDown) disableMouse();
                    resetMove();
                    break;
                default:
                    break;
            }
            return true;
        }

        private void enableMouse() {
            bridge.sendMouseButton(0, true);
            mouseDown = true;
        }

        private void disableMouse() {
            bridge.sendMouseButton(0, false);
            mouseDown = false;
        }

        private void setMoveStart(MotionEvent event) {
            startX = event.getX();
            startY = event.getY();
        }

        private void resetMove() {
            startX = startY = -1f;
        }

        private boolean hasStartedMoving() {
            return startX != -1f || startY != -1f;
        }

        public void prepareForSwitching() {
            tracker.cancelTracking();
            scroller.resetScrollOvershoot();
            resetMove();
            if (mouseDown) disableMouse();
        }
    }

    // ---------------------------------------------------------- In-Game mode
    private final class InGameEventProcessor implements TouchProcessor {
        private final PointerTracker tracker = new PointerTracker();
        private final LeftClickGesture leftClick = new LeftClickGesture();
        private final RightClickGesture rightClick = new RightClickGesture();
        private boolean eventTransitioned = true;

        public boolean processTouchEvent(MotionEvent event) {
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    tracker.startTracking(event);
                    eventTransitioned = false;
                    checkGestures();
                    break;
                case MotionEvent.ACTION_MOVE: {
                    tracker.trackEvent(event);
                    float[] vector = tracker.getMotionVector();
                    leftClick.setMotion(vector[0], vector[1]);
                    rightClick.setMotion(vector[0], vector[1]);
                    bridge.applyLookVector(vector[0], vector[1]);
                    checkGestures();
                    break;
                }
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    tracker.cancelTracking();
                    cancelGestures(false);
                    break;
                default:
                    break;
            }
            return true;
        }

        private void checkGestures() {
            leftClick.inputEvent();
            if (!eventTransitioned) rightClick.inputEvent();
        }

        private void cancelGestures(boolean isSwitching) {
            eventTransitioned = true;
            leftClick.cancel(isSwitching);
            rightClick.cancel(isSwitching);
        }

        public void prepareForSwitching() {
            tracker.cancelTracking();
            cancelGestures(true);
        }

        private final class LeftClickGesture extends ValidatorGesture {
            private boolean mouseActivated = false;

            @Override
            protected int getGestureDelay() {
                return LONGPRESS_TRIGGER_MS;
            }

            @Override
            boolean checkAndTrigger() {
                if (travelBelowThreshold(bridge.dp(LEFT_CLICK_STILL_THRESHOLD_DP))) {
                    bridge.sendMouseButton(0, true);
                    mouseActivated = true;
                }
                return true;
            }

            @Override
            void onGestureCancelled(boolean isSwitching) {
                if (mouseActivated) {
                    bridge.sendMouseButton(0, false);
                    mouseActivated = false;
                }
            }
        }

        private final class RightClickGesture extends ValidatorGesture {
            private boolean enabled = true;
            private boolean valid = true;

            @Override
            void onGestureSubmitted() {
                enabled = false;
                valid = true;
            }

            @Override
            boolean shouldSubmitGesture() {
                return enabled;
            }

            @Override
            protected int getGestureDelay() {
                return RIGHT_CLICK_DELAY_MS;
            }

            @Override
            boolean checkAndTrigger() {
                valid = false;
                return true;
            }

            @Override
            void onGestureCancelled(boolean isSwitching) {
                enabled = true;
                if (!valid || isSwitching) return;
                if (!travelBelowThreshold(bridge.dp(LEFT_CLICK_STILL_THRESHOLD_DP))) return;
                bridge.sendMouseButton(1, true);
                bridge.sendMouseButton(1, false);
            }
        }

        private abstract class ValidatorGesture implements Runnable {
            private boolean active = false;
            protected float travelX = 0f, travelY = 0f;

            boolean inputEvent() {
                if (!shouldSubmitGesture()) return false;
                if (submit()) {
                    travelX = 0f;
                    travelY = 0f;
                    onGestureSubmitted();
                }
                return active;
            }

            private boolean submit() {
                if (active) return false;
                handler.postDelayed(this, getGestureDelay());
                active = true;
                return true;
            }

            void setMotion(float dx, float dy) {
                travelX += dx;
                travelY += dy;
            }

            protected boolean travelBelowThreshold(float threshold) {
                return (double) travelX * travelX + (double) travelY * travelY
                        <= (double) threshold * threshold;
            }

            void cancel(boolean isSwitching) {
                if (!active) return;
                handler.removeCallbacks(this);
                onGestureCancelled(isSwitching);
                active = false;
            }

            @Override
            public final void run() {
                if (checkAndTrigger()) return;
                active = false;
                onGestureCancelled(false);
            }

            void onGestureSubmitted() {}
            boolean shouldSubmitGesture() { return true; }
            protected abstract int getGestureDelay();
            abstract boolean checkAndTrigger();
            abstract void onGestureCancelled(boolean isSwitching);
        }
    }

    // ------------------------------------------------------------- Helpers
    private static boolean isFingerStill(float startX, float startY, float endX, float endY,
                                         float threshold) {
        float dx = endX - startX;
        float dy = endY - startY;
        return (double) dx * dx + (double) dy * dy <= (double) threshold * threshold;
    }

    private static final class PointerTracker {
        private boolean coldStart = true;
        private int trackedPointerId;
        private int pointerCount;
        private float lastX, lastY;
        private final float[] motionVector = new float[2];

        void startTracking(MotionEvent event) {
            coldStart = false;
            trackedPointerId = event.getPointerId(0);
            pointerCount = event.getPointerCount();
            lastX = event.getX();
            lastY = event.getY();
        }

        void cancelTracking() {
            coldStart = true;
        }

        int trackEvent(MotionEvent event) {
            int index = event.findPointerIndex(trackedPointerId);
            int count = event.getPointerCount();
            if (index == -1 || pointerCount != count || coldStart) {
                startTracking(event);
                index = 0;
            }
            float x = event.getX(index);
            float y = event.getY(index);
            motionVector[0] = x - lastX;
            motionVector[1] = y - lastY;
            lastX = x;
            lastY = y;
            return index;
        }

        float[] getMotionVector() {
            return motionVector;
        }
    }

    private final class Scroller {
        private final float threshold;
        private float overshootH, overshootV;

        Scroller(float threshold) {
            this.threshold = threshold;
        }

        void performScroll(float[] vector) {
            float h = (vector[0] / threshold) + overshootH;
            float v = (vector[1] / threshold) + overshootV;
            int hRound = (int) h, vRound = (int) v;
            if (hRound != 0 || vRound != 0) bridge.sendScroll(h, v);
            overshootH = h - hRound;
            overshootV = v - vRound;
        }

        void resetScrollOvershoot() {
            overshootH = overshootV = 0f;
        }
    }

    /** Mojo TapDetector(1, DETECTION_METHOD_BOTH): DOWN + UP within 300ms & 50dp. */
    private static final class TapDetector {
        private static final int TAP_MAX_DELTA_MS = 300;
        private int currentTapNumber = 0;
        private long lastEventTime = 0L;
        private float lastX = 9999f, lastY = 9999f;
        private final float slopSquarePx;

        TapDetector(float slopSquarePx) {
            this.slopSquarePx = slopSquarePx;
        }

        boolean onTouchEvent(MotionEvent event) {
            int action = event.getActionMasked();
            int index;
            if (action == MotionEvent.ACTION_DOWN) index = 0;
            else if (action == MotionEvent.ACTION_UP) index = 0;
            else if (action == MotionEvent.ACTION_POINTER_DOWN || action == MotionEvent.ACTION_POINTER_UP) {
                index = event.getActionIndex();
            } else return false;

            float x = event.getX(index);
            float y = event.getY(index);
            long time = event.getEventTime();
            long deltaTime = time - lastEventTime;
            float dx = lastX - x;
            float dy = lastY - y;
            lastEventTime = time;
            lastX = x;
            lastY = y;

            if (currentTapNumber > 0) {
                if (deltaTime > TAP_MAX_DELTA_MS
                        || (double) dx * dx + (double) dy * dy > slopSquarePx) {
                    if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_POINTER_UP) {
                        reset();
                        return false;
                    }
                    currentTapNumber = 0;
                }
            }

            currentTapNumber += 1;
            if (currentTapNumber >= 2) {
                reset();
                return true;
            }
            return false;
        }

        private void reset() {
            currentTapNumber = 0;
            lastEventTime = 0L;
            lastX = 9999f;
            lastY = 9999f;
        }
    }
}
