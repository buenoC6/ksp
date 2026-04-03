// src/shaders/atmosphere.glsl
precision mediump float;
uniform vec3 camPos;
varying vec3 vNormal;

void main() {
  float intensity = 1.0 - max(dot(normalize(vNormal), normalize(camPos)), 0.0);
  gl_FragColor = vec4(vec3(intensity), 1.0);
}