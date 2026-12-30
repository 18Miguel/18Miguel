import { ARTBOARD, NECK_Y } from "./artboard.js"
import { HEAD_POSES } from "./head-poses.js"
import { clamp, interpolate } from "./math.js"

const ATLAS_SIZE = 3360
const MAXIMUM_YAW_DEGREES = 30
const CANVAS_REGION = { left: 60, top: 110, width: 680, height: 650 }
const CANVAS_RESOLUTION = { multiplier: 1.35, minimum: 0.8, maximum: 2.1 }
const POSE_SETTLING_AMOUNT = 0.12
const MOUTH_HALF_WIDTH = 30
const SMILE_AMOUNT = 3.2
const IRIS_EYE_CORNER_MARGIN = 9
const CORNER_POSITIONS = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])
const CORNER_ATTRIBUTE_LOCATION = 0
const TEXTURES = [
  { uniformName: "poseAtlas", source: "character/head-poses.webp", usesMipmaps: true },
  { uniformName: "eyeMaskAtlas", source: "character/head-eyes.webp", usesMipmaps: false },
  { uniformName: "motionAtlas", source: "character/head-flow.png", usesMipmaps: false },
  { uniformName: "irisTexture", source: "character/head-iris.webp", usesMipmaps: false },
]

const canvas = document.querySelector("#character-head-canvas")
const stillImage = document.querySelector("#character-head-still")
let webgl
let uniformLocations
let isReady = false

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = source
  })
}

async function loadText(source) {
  const response = await fetch(source)
  if (!response.ok) {
    throw new Error(`Could not load ${source}: ${response.status}`)
  }
  return response.text()
}

function compileShader(type, source) {
  const shader = webgl.createShader(type)
  webgl.shaderSource(shader, source)
  webgl.compileShader(shader)
  if (!webgl.getShaderParameter(shader, webgl.COMPILE_STATUS))
    throw new Error(webgl.getShaderInfoLog(shader))

  return shader
}

function createProgram(vertexSource, fragmentSource) {
  const program = webgl.createProgram()
  webgl.attachShader(program, compileShader(webgl.VERTEX_SHADER, vertexSource))
  webgl.attachShader(program, compileShader(webgl.FRAGMENT_SHADER, fragmentSource))
  webgl.bindAttribLocation(program, CORNER_ATTRIBUTE_LOCATION, "cornerPosition")
  webgl.linkProgram(program)
  if (!webgl.getProgramParameter(program, webgl.LINK_STATUS))
    throw new Error(webgl.getProgramInfoLog(program))

  return program
}

function findUniformLocations(program) {
  const locations = {}
  const uniformCount = webgl.getProgramParameter(program, webgl.ACTIVE_UNIFORMS)
  for (let index = 0; index < uniformCount; index++) {
    const { name } = webgl.getActiveUniform(program, index)
    locations[name] = webgl.getUniformLocation(program, name)
  }
  return locations
}

function uploadTexture(textureUnit, image, usesMipmaps) {
  webgl.activeTexture(webgl.TEXTURE0 + textureUnit)
  webgl.bindTexture(webgl.TEXTURE_2D, webgl.createTexture())
  webgl.texImage2D(webgl.TEXTURE_2D, 0, webgl.RGBA, webgl.RGBA, webgl.UNSIGNED_BYTE, image)
  webgl.texParameteri(webgl.TEXTURE_2D, webgl.TEXTURE_WRAP_S, webgl.CLAMP_TO_EDGE)
  webgl.texParameteri(webgl.TEXTURE_2D, webgl.TEXTURE_WRAP_T, webgl.CLAMP_TO_EDGE)
  webgl.texParameteri(
    webgl.TEXTURE_2D,
    webgl.TEXTURE_MIN_FILTER,
    usesMipmaps ? webgl.LINEAR_MIPMAP_LINEAR : webgl.LINEAR,
  )
  webgl.texParameteri(webgl.TEXTURE_2D, webgl.TEXTURE_MAG_FILTER, webgl.LINEAR)
  if (usesMipmaps) webgl.generateMipmap(webgl.TEXTURE_2D)

}

function uploadCornerPositions() {
  webgl.bindBuffer(webgl.ARRAY_BUFFER, webgl.createBuffer())
  webgl.bufferData(webgl.ARRAY_BUFFER, CORNER_POSITIONS, webgl.STATIC_DRAW)
  webgl.enableVertexAttribArray(CORNER_ATTRIBUTE_LOCATION)
  webgl.vertexAttribPointer(CORNER_ATTRIBUTE_LOCATION, 2, webgl.FLOAT, false, 0, 0)
}

function setReady(ready) {
  isReady = ready
  canvas.style.opacity = ready ? 1 : 0
  stillImage.style.opacity = ready ? 0 : 1
}

async function loadHead() {
  webgl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
  })
  if (!webgl || webgl.getParameter(webgl.MAX_TEXTURE_SIZE) < ATLAS_SIZE)
    return

  const [vertexSource, fragmentSource, ...images] = await Promise.all([
    loadText("character/head.vertex.glsl"),
    loadText("character/head.fragment.glsl"),
    ...TEXTURES.map(({ source }) => loadImage(source)),
  ])
  const program = createProgram(vertexSource, fragmentSource)
  uniformLocations = findUniformLocations(program)
  webgl.useProgram(program)

  webgl.pixelStorei(webgl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  webgl.pixelStorei(webgl.UNPACK_COLORSPACE_CONVERSION_WEBGL, webgl.NONE)
  TEXTURES.forEach(({ uniformName, usesMipmaps }, textureUnit) => {
    uploadTexture(textureUnit, images[textureUnit], usesMipmaps)
    webgl.uniform1i(uniformLocations[uniformName], textureUnit)
  })

  uploadCornerPositions()
  webgl.enable(webgl.BLEND)
  webgl.blendFunc(webgl.ONE, webgl.ONE_MINUS_SRC_ALPHA)
  setReady(true)
}

function placeCanvas() {
  const { left, top, width, height } = CANVAS_REGION
  canvas.style.left = `${(left / ARTBOARD.width) * 100}%`
  canvas.style.top = `${(top / ARTBOARD.height) * 100}%`
  canvas.style.width = `${(width / ARTBOARD.width) * 100}%`
  canvas.style.height = `${(height / ARTBOARD.height) * 100}%`
}

export function initializeHead() {
  placeCanvas()
  canvas.addEventListener("webglcontextlost", () => setReady(false))
  loadHead().catch((error) => {
    console.warn("The animated head is unavailable, showing the still image instead.", error)
  })
}

export function resizeHeadCanvas(devicePixelsPerArtboardUnit) {
  const { multiplier, minimum, maximum } = CANVAS_RESOLUTION
  const resolution = clamp(devicePixelsPerArtboardUnit * multiplier, minimum, maximum)
  const width = Math.round(CANVAS_REGION.width * resolution)
  const height = Math.round(CANVAS_REGION.height * resolution)
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
}

function interpolateValues(start, end, amount) {
  return Object.fromEntries(
    Object.keys(start).map((name) => [name, interpolate(start[name], end[name], amount)]),
  )
}

function findPose(yawDegrees) {
  let poseIndex = 0
  while (poseIndex < HEAD_POSES.length - 2 && HEAD_POSES[poseIndex + 1].yawDegrees < yawDegrees) {
    poseIndex++
  }
  const currentPose = HEAD_POSES[poseIndex]
  const nextPose = HEAD_POSES[poseIndex + 1]
  const linearBlend = clamp(
    (yawDegrees - currentPose.yawDegrees) / (nextPose.yawDegrees - currentPose.yawDegrees),
  )
  const poseBlend = linearBlend - Math.sin(linearBlend * 2 * Math.PI) * POSE_SETTLING_AMOUNT

  return {
    poseIndex,
    poseBlend,
    mouth: interpolateValues(currentPose.mouth, nextPose.mouth, poseBlend),
    leftEye: interpolateValues(currentPose.leftEye, nextPose.leftEye, poseBlend),
    rightEye: interpolateValues(currentPose.rightEye, nextPose.rightEye, poseBlend),
  }
}

function setEyeUniforms(side, eye, gazeOffsetX, gazeOffsetY) {
  const horizontalReach = eye.halfWidth - IRIS_EYE_CORNER_MARGIN
  const irisX = clamp(
    eye.irisX + gazeOffsetX,
    eye.centerX - horizontalReach,
    eye.centerX + horizontalReach,
  )
  webgl.uniform2f(uniformLocations[`${side}IrisCenter`], irisX, eye.irisY + gazeOffsetY)
  webgl.uniform4f(
    uniformLocations[`${side}EyeShape`],
    eye.centerX,
    eye.halfWidth,
    eye.top,
    eye.bottom,
  )
}

function setHeadUniforms({ pose, yawRadians, rollRadians, neckX, neckY, headState }) {
  const { tilt, gazeX, gazeY, blinkAmount } = headState
  const { left, top, width, height } = CANVAS_REGION
  const rollCosine = Math.cos(rollRadians)
  const rollSine = Math.sin(rollRadians)
  const gazeOffsetX = (11.5 * Math.sin(yawRadians)) / 0.5 + gazeX * 7
  const gazeOffsetY = gazeY * 4.6
  const irisWidthScale = Math.cos(clamp(Math.abs(gazeOffsetX) / 38) * 0.9)

  webgl.uniform4f(uniformLocations.canvasRegion, left, top, width, height)
  webgl.uniform4f(uniformLocations.headRotation, rollCosine, rollSine, -rollSine, rollCosine)
  webgl.uniform2f(uniformLocations.neckPosition, neckX, neckY)
  webgl.uniform1f(uniformLocations.poseIndex, pose.poseIndex)
  webgl.uniform1f(uniformLocations.poseBlend, pose.poseBlend)
  webgl.uniform1f(uniformLocations.blinkAmount, blinkAmount)
  webgl.uniform1f(uniformLocations.tiltAmount, tilt)
  webgl.uniform2f(uniformLocations.mouthCenter, pose.mouth.x, pose.mouth.y)
  webgl.uniform1f(uniformLocations.mouthHalfWidth, MOUTH_HALF_WIDTH * Math.cos(yawRadians))
  webgl.uniform1f(uniformLocations.smileAmount, SMILE_AMOUNT)
  webgl.uniform1f(uniformLocations.irisWidthScale, irisWidthScale)
  setEyeUniforms("left", pose.leftEye, gazeOffsetX, gazeOffsetY)
  setEyeUniforms("right", pose.rightEye, gazeOffsetX, gazeOffsetY)
}

export function drawHead(headState) {
  const yawDegrees = headState.yaw * MAXIMUM_YAW_DEGREES
  const yawRadians = (yawDegrees * Math.PI) / 180
  const rollRadians = (headState.rollDegrees * Math.PI) / 180
  const neckX = ARTBOARD.centerX + headState.offsetX
  const neckY = NECK_Y + headState.offsetY

  if (isReady) {
    const pose = findPose(yawDegrees)
    webgl.viewport(0, 0, canvas.width, canvas.height)
    webgl.clearColor(0, 0, 0, 0)
    webgl.clear(webgl.COLOR_BUFFER_BIT)
    setHeadUniforms({ pose, yawRadians, rollRadians, neckX, neckY, headState })
    webgl.drawArrays(webgl.TRIANGLE_STRIP, 0, 4)
  }

  return { x: neckX + Math.sin(yawRadians) * 95, y: neckY + headState.tilt * 17 }
}
