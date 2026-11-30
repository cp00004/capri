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

    float amp = pow(sin(progress * 3.14159265), 0.7);
    float cells = mix(460.0, 9.0, amp);

    vec2 q = (floor(uv * cells) + 0.5) / cells;

    vec4 a = texture(source1, q);
    vec4 b = texture(source2, q);
    vec4 col = mix(a, b, smoothstep(0.38, 0.62, progress));

    vec2 f = abs(fract(uv * cells) - 0.5) * 2.0;
    float seam = max(f.x, f.y);
    col.rgb *= 1.0 - amp * 0.20 * smoothstep(0.84, 1.0, seam);

    fragColor = col * qt_Opacity;
}
