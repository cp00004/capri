#version 440

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    float progress;
    float time;
};

layout(binding = 1) uniform sampler2D source1;
layout(binding = 2) uniform sampler2D source2;

void main() {
    vec2 uv = qt_TexCoord0;

    float p = smoothstep(0.0, 1.0, progress);
    float speed = 4.0 * p * (1.0 - p);      // 0 at both ends, 1 in the middle
    float blur = speed * 0.030;

    float seamX = 1.0 - p;
    float m = step(seamX, uv.x);

    vec3 acc = vec3(0.0);
    for (int i = 0; i < 8; ++i) {
        float k = (float(i) / 7.0 - 0.5) * blur;
        vec3 co = texture(source1, clamp(vec2(uv.x + p + k, uv.y), 0.001, 0.999)).rgb;
        vec3 cn = texture(source2, clamp(vec2(uv.x - seamX + k, uv.y), 0.001, 0.999)).rgb;
        acc += mix(co, cn, m);
    }
    vec3 col = acc / 8.0;

    float seam = 1.0 - smoothstep(0.0, 0.006 + blur, abs(uv.x - seamX));
    col += vec3(0.78, 0.88, 1.0) * seam * 0.35 * speed;

    fragColor = vec4(col, 1.0) * qt_Opacity;
}
