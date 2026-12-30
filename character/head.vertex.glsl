#version 300 es

in vec2 cornerPosition;

uniform vec4 canvasRegion;
uniform vec4 headRotation;
uniform vec2 neckPosition;

out vec2 cellPosition;

const float CELL_SIZE = 320.0;
const float ARTBOARD_UNITS_PER_CELL_PIXEL = 1.86;
const vec2 NECK_IN_CELL = vec2(160.0, 304.0);

void main() {
  cellPosition = cornerPosition * CELL_SIZE;
  vec2 position = (cellPosition - NECK_IN_CELL) * ARTBOARD_UNITS_PER_CELL_PIXEL;
  position = vec2(
    headRotation.x * position.x + headRotation.z * position.y,
    headRotation.y * position.x + headRotation.w * position.y
  ) + neckPosition;
  position = (position - canvasRegion.xy) / canvasRegion.zw;
  gl_Position = vec4(position.x * 2.0 - 1.0, 1.0 - position.y * 2.0, 0.0, 1.0);
}
