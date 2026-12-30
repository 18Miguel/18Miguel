#version 300 es
precision highp float;

in vec2 cellPosition;
out vec4 outputColor;

uniform sampler2D poseAtlas;
uniform sampler2D eyeMaskAtlas;
uniform sampler2D motionAtlas;
uniform sampler2D irisTexture;
uniform float poseIndex;
uniform float poseBlend;
uniform float blinkAmount;
uniform float tiltAmount;
uniform vec2 leftIrisCenter;
uniform vec2 rightIrisCenter;
uniform float irisWidthScale;
uniform vec4 leftEyeShape;
uniform vec4 rightEyeShape;
uniform vec2 mouthCenter;
uniform float mouthHalfWidth;
uniform float smileAmount;

const float CELL_SIZE = 320.0;
const float ATLAS_COLUMNS = 5.0;
const float IRIS_RADIUS = 17.2;
const float IRIS_EDGE_SOFTNESS = 0.55;
const float POSE_SHARPNESS_BIAS = -0.6;
const vec3 LASH_COLOR = vec3(0.20, 0.135, 0.115);

float lashStrength = 0.0;

vec2 atlasCoordinates(float index, vec2 point) {
  point = clamp(point, 1.5, 318.5) / CELL_SIZE;
  vec2 cell = vec2(mod(index, ATLAS_COLUMNS), floor(index / ATLAS_COLUMNS));
  return (cell + point) / ATLAS_COLUMNS;
}

vec2 closeEyelids(vec2 point, vec4 eyeShape) {
  float eyeCenterX = eyeShape.x;
  float eyeHalfWidth = eyeShape.y;
  float eyeTop = eyeShape.z;
  float eyeBottom = eyeShape.w;

  float horizontalOffset = (point.x - eyeCenterX) / (eyeHalfWidth * 1.16);
  if (abs(horizontalOffset) >= 1.0) {
    return point;
  }

  float archHeight = 1.0 - horizontalOffset * horizontalOffset;
  float shutAmount = smoothstep(0.55, 0.85, blinkAmount);
  float eyeMiddle = mix(eyeTop, eyeBottom, 0.56);

  float openUpperLid = eyeMiddle
    - (eyeMiddle - eyeTop + 4.6 + 3.0 * shutAmount) * archHeight
    - 3.0 * shutAmount * sqrt(archHeight);
  float openLowerLid = eyeMiddle + (eyeBottom - eyeMiddle + 0.5 + 1.5 * shutAmount) * archHeight;
  float closedLidLine = eyeMiddle + (eyeBottom - eyeMiddle) * 0.62 * archHeight;

  float lashThickness = 4.4 * archHeight * (1.0 - shutAmount);
  float upperLid = mix(mix(openUpperLid, closedLidLine, blinkAmount), closedLidLine, shutAmount)
    - lashThickness * 0.6 * blinkAmount;
  float lowerLid = mix(
    mix(openLowerLid, closedLidLine, blinkAmount * blinkAmount),
    closedLidLine,
    shutAmount
  );
  float upperSkinStart = eyeTop - 12.0;
  float lowerSkinEnd = openLowerLid + 13.0;

  float closedLashLine = exp(
    -pow((point.y - closedLidLine) / mix(0.75, 1.25, archHeight), 2.0)
  );
  lashStrength = max(lashStrength, shutAmount * closedLashLine * smoothstep(0.0, 0.22, archHeight));

  if (point.y > upperSkinStart && point.y <= upperLid) {
    point.y = upperSkinStart
      + (point.y - upperSkinStart) * (openUpperLid - upperSkinStart) / (upperLid - upperSkinStart);
  } else if (point.y > upperLid && point.y <= upperLid + lashThickness) {
    point.y = openUpperLid + point.y - upperLid;
  } else if (point.y > upperLid + lashThickness && point.y < lowerLid) {
    point.y = openUpperLid + lashThickness
      + (point.y - upperLid - lashThickness) * (openLowerLid - openUpperLid - lashThickness)
      / max(lowerLid - upperLid - lashThickness, 0.01);
  } else if (point.y >= lowerLid && point.y < lowerSkinEnd) {
    point.y = openLowerLid
      + (point.y - lowerLid) * (lowerSkinEnd - openLowerLid) / (lowerSkinEnd - lowerLid);
  }
  return point;
}

float tiltDisplacement(vec2 point) {
  float distanceFromFaceCenter = (point.x - mix(160.0, mouthCenter.x, 0.6)) / 126.0;
  float faceDepth = sqrt(max(0.0, 1.0 - distanceFromFaceCenter * distanceFromFaceCenter));
  float chinAmount = smoothstep(235.0, 300.0, point.y);
  float travel = tiltAmount > 0.0
    ? 16.5 * (1.0 - 0.38 * chinAmount)
    : 15.0 * (1.0 - 0.18 * chinAmount);
  return tiltAmount * travel * faceDepth * smoothstep(20.0, 150.0, point.y);
}

vec2 applySmile(vec2 point) {
  vec2 mouthOffset = (point - mouthCenter) / vec2(mouthHalfWidth, 1.0);
  float squaredOffsetX = mouthOffset.x * mouthOffset.x;
  float squaredOffsetY = mouthOffset.y * mouthOffset.y;
  point.y += smileAmount
    * (min(squaredOffsetX, 1.6) - 0.25)
    * exp(-squaredOffsetX * squaredOffsetX * 0.32)
    * exp(-squaredOffsetY / 210.0);
  point.x -= mouthOffset.x * 1.3
    * exp(-squaredOffsetX * 0.9)
    * exp(-squaredOffsetY / 120.0)
    * smileAmount * 0.3;
  return point;
}

vec3 paintIris(vec3 eyeColor, vec2 point, float eyelidShade) {
  bool isLeftEye = point.x < (leftIrisCenter.x + rightIrisCenter.x) * 0.5;
  vec2 irisCenter = isLeftEye ? leftIrisCenter : rightIrisCenter;
  vec2 irisOffset = (point - irisCenter) / vec2(irisWidthScale, 1.0);
  float distanceFromIris = length(irisOffset);
  float irisCoverage = 1.0 - smoothstep(
    IRIS_RADIUS - IRIS_EDGE_SOFTNESS,
    IRIS_RADIUS + IRIS_EDGE_SOFTNESS,
    distanceFromIris
  );

  vec3 irisColor = texture(irisTexture, (irisOffset / (IRIS_RADIUS * 1.12)) * 0.5 + 0.5).rgb;
  irisColor *= 1.0 - 0.45 * smoothstep(14.6, 17.0, distanceFromIris);

  vec3 paintedColor = mix(eyeColor, irisColor, irisCoverage) * mix(0.80, 1.0, eyelidShade);
  float shadowAroundIris = (1.0 - irisCoverage) * smoothstep(21.0, 17.0, distanceFromIris);
  return paintedColor * (1.0 - 0.10 * shadowAroundIris);
}

void main() {
  vec2 point = cellPosition;
  point.y -= tiltDisplacement(point);
  if (blinkAmount > 0.0) {
    point = closeEyelids(point, leftEyeShape);
    point = closeEyelids(point, rightEyeShape);
  }
  point = applySmile(point);

  vec2 motion = (texture(motionAtlas, atlasCoordinates(poseIndex, point)).rg * 255.0 - 128.0) / 8.0;
  vec2 currentPosePoint = point - poseBlend * motion;
  vec2 nextPosePoint = point + (1.0 - poseBlend) * motion;
  vec2 currentPoseCoordinates = atlasCoordinates(poseIndex, currentPosePoint);
  vec2 nextPoseCoordinates = atlasCoordinates(poseIndex + 1.0, nextPosePoint);

  vec4 currentPoseColor = texture(poseAtlas, currentPoseCoordinates, POSE_SHARPNESS_BIAS);
  vec4 nextPoseColor = texture(poseAtlas, nextPoseCoordinates, POSE_SHARPNESS_BIAS);
  currentPoseColor.rgb *= currentPoseColor.a;
  nextPoseColor.rgb *= nextPoseColor.a;
  float crossfade = smoothstep(0.38, 0.62, poseBlend);
  vec4 color = mix(currentPoseColor, nextPoseColor, crossfade);

  float eyeCoverage = mix(
    texture(eyeMaskAtlas, currentPoseCoordinates).r,
    texture(eyeMaskAtlas, nextPoseCoordinates).r,
    crossfade
  );
  if (eyeCoverage > 0.003) {
    vec2 eyelidShadowOffset = vec2(0.0, 3.6);
    float eyelidShade = mix(
      texture(eyeMaskAtlas, atlasCoordinates(poseIndex, currentPosePoint - eyelidShadowOffset)).r,
      texture(eyeMaskAtlas, atlasCoordinates(poseIndex + 1.0, nextPosePoint - eyelidShadowOffset)).r,
      poseBlend
    );
    color.rgb = mix(color.rgb, paintIris(color.rgb, point, eyelidShade), eyeCoverage);
  }

  color.rgb = mix(color.rgb, LASH_COLOR, lashStrength * 0.92);
  outputColor = color;
}
