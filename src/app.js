import './style.css'
import * as THREE from 'three'
import { initCursor } from './cursor'
import { createSculptureReaction, REACTION_STRENGTH } from './sculpture-reaction.mjs'
import { createSculpturePresses, MAX_SURFACE_PRESSES } from './sculpture-press.mjs'

initCursor()
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

/**
 * Perlin noise 
 */
// Perlin noise 
const noise = `
  // GLSL textureless classic 3D noise "cnoise",
  // with an RSL-style periodic variant "pnoise".
  // Author:  Stefan Gustavson (stefan.gustavson@liu.se)
  // Version: 2011-10-11
  //
  // Many thanks to Ian McEwan of Ashima Arts for the
  // ideas for permutation and gradient selection.
  //
  // Copyright (c) 2011 Stefan Gustavson. All rights reserved.
  // Distributed under the MIT license. See LICENSE file.
  // https://github.com/ashima/webgl-noise
  //

  vec3 mod289(vec3 x)
  {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
  }

  vec4 mod289(vec4 x)
  {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
  }

  vec4 permute(vec4 x)
  {
    return mod289(((x*34.0)+1.0)*x);
  }

  vec4 taylorInvSqrt(vec4 r)
  {
    return 1.79284291400159 - 0.85373472095314 * r;
  }

  vec3 fade(vec3 t) {
    return t*t*t*(t*(t*6.0-15.0)+10.0);
  }

  // Classic Perlin noise, periodic variant
  float pnoise(vec3 P, vec3 rep)
  {
    vec3 Pi0 = mod(floor(P), rep); // Integer part, modulo period
    vec3 Pi1 = mod(Pi0 + vec3(1.0), rep); // Integer part + 1, mod period
    Pi0 = mod289(Pi0);
    Pi1 = mod289(Pi1);
    vec3 Pf0 = fract(P); // Fractional part for interpolation
    vec3 Pf1 = Pf0 - vec3(1.0); // Fractional part - 1.0
    vec4 ix = vec4(Pi0.x, Pi1.x, Pi0.x, Pi1.x);
    vec4 iy = vec4(Pi0.yy, Pi1.yy);
    vec4 iz0 = Pi0.zzzz;
    vec4 iz1 = Pi1.zzzz;

    vec4 ixy = permute(permute(ix) + iy);
    vec4 ixy0 = permute(ixy + iz0);
    vec4 ixy1 = permute(ixy + iz1);

    vec4 gx0 = ixy0 * (1.0 / 7.0);
    vec4 gy0 = fract(floor(gx0) * (1.0 / 7.0)) - 0.5;
    gx0 = fract(gx0);
    vec4 gz0 = vec4(0.5) - abs(gx0) - abs(gy0);
    vec4 sz0 = step(gz0, vec4(0.0));
    gx0 -= sz0 * (step(0.0, gx0) - 0.5);
    gy0 -= sz0 * (step(0.0, gy0) - 0.5);

    vec4 gx1 = ixy1 * (1.0 / 7.0);
    vec4 gy1 = fract(floor(gx1) * (1.0 / 7.0)) - 0.5;
    gx1 = fract(gx1);
    vec4 gz1 = vec4(0.5) - abs(gx1) - abs(gy1);
    vec4 sz1 = step(gz1, vec4(0.0));
    gx1 -= sz1 * (step(0.0, gx1) - 0.5);
    gy1 -= sz1 * (step(0.0, gy1) - 0.5);

    vec3 g000 = vec3(gx0.x,gy0.x,gz0.x);
    vec3 g100 = vec3(gx0.y,gy0.y,gz0.y);
    vec3 g010 = vec3(gx0.z,gy0.z,gz0.z);
    vec3 g110 = vec3(gx0.w,gy0.w,gz0.w);
    vec3 g001 = vec3(gx1.x,gy1.x,gz1.x);
    vec3 g101 = vec3(gx1.y,gy1.y,gz1.y);
    vec3 g011 = vec3(gx1.z,gy1.z,gz1.z);
    vec3 g111 = vec3(gx1.w,gy1.w,gz1.w);

    vec4 norm0 = taylorInvSqrt(vec4(dot(g000, g000), dot(g010, g010), dot(g100, g100), dot(g110, g110)));
    g000 *= norm0.x;
    g010 *= norm0.y;
    g100 *= norm0.z;
    g110 *= norm0.w;
    vec4 norm1 = taylorInvSqrt(vec4(dot(g001, g001), dot(g011, g011), dot(g101, g101), dot(g111, g111)));
    g001 *= norm1.x;
    g011 *= norm1.y;
    g101 *= norm1.z;
    g111 *= norm1.w;

    float n000 = dot(g000, Pf0);
    float n100 = dot(g100, vec3(Pf1.x, Pf0.yz));
    float n010 = dot(g010, vec3(Pf0.x, Pf1.y, Pf0.z));
    float n110 = dot(g110, vec3(Pf1.xy, Pf0.z));
    float n001 = dot(g001, vec3(Pf0.xy, Pf1.z));
    float n101 = dot(g101, vec3(Pf1.x, Pf0.y, Pf1.z));
    float n011 = dot(g011, vec3(Pf0.x, Pf1.yz));
    float n111 = dot(g111, Pf1);

    vec3 fade_xyz = fade(Pf0);
    vec4 n_z = mix(vec4(n000, n100, n010, n110), vec4(n001, n101, n011, n111), fade_xyz.z);
    vec2 n_yz = mix(n_z.xy, n_z.zw, fade_xyz.y);
    float n_xyz = mix(n_yz.x, n_yz.y, fade_xyz.x);
    return 2.2 * n_xyz;
  }
`;
// fin perlin noise 

// Rotation test
const rotation = `
  mat3 rotation3dY(float angle) {
    float s = sin(angle);
    float c = cos(angle);

    return mat3(
      c, 0.0, -s,
      0.0, 1.0, 0.0,
      s, 0.0, c
    );
  }
  
  vec3 rotateY(vec3 v, float angle) {
    return rotation3dY(angle) * v;
  }  
`;

// Vertext shader test 
const vertexShader = `  
  varying vec3 vNormal;
  varying vec3 vSurfaceDirection;
  
  uniform float uTime;
  uniform float uSpeed;
  uniform float uNoiseDensity;
  uniform float uNoiseStrength;
  uniform float uReaction;
  uniform float uReactionTime;
  uniform vec3 uPressPoints[${MAX_SURFACE_PRESSES}];
  uniform vec3 uPressDirections[${MAX_SURFACE_PRESSES}];
  uniform vec4 uPressShapes[${MAX_SURFACE_PRESSES}];
  uniform vec3 uPressTangents[${MAX_SURFACE_PRESSES}];
  uniform vec3 uPressStretches[${MAX_SURFACE_PRESSES}];
  uniform float uPressAmounts[${MAX_SURFACE_PRESSES}];
    uniform float uFrequency;
  uniform float uAmplitude;
  
    ${noise}

    ${rotation}
  
  void main() {
    float t = uTime * uSpeed;
    float distortion = pnoise((normal + t) * uNoiseDensity, vec3(10.0)) * uNoiseStrength;

    vec3 pos = position + (normal * distortion);
    float angle = sin(uv.y * uFrequency + t) * uAmplitude;
    pos = rotateY(pos, angle);    
    if (uReaction > 0.0) {
      float ripple = pnoise(normal * 3.5 + vec3(uReactionTime * 0.8), vec3(10.0));
      pos += normal * ripple * 0.14 * uReaction;
      pos = rotateY(pos, sin(position.y * 3.0 + uReactionTime * 4.0) * 0.08 * uReaction);
    }
    
    // A soft, local indentation around each contact; the opposite side stays intact.
    float indentation = 0.0;
    vec3 dentDisplacement = vec3(0.0);
    vec3 dentGradient = vec3(0.0);
    vec3 stretchDisplacement = vec3(0.0);
    vec3 stretchGradient = vec3(0.0);
    for (int i = 0; i < ${MAX_SURFACE_PRESSES}; i++) {
      // Pull a broad patch of material, leaving the far side almost untouched.
      float pullAlignment = dot(normal, uPressPoints[i]);
      float pullInfluence = exp(-3.0 * (1.0 - pullAlignment));
      stretchDisplacement += uPressStretches[i] * pullInfluence;
      stretchGradient -= 3.0 * pullInfluence * dot(normal, uPressStretches[i])
          * (uPressPoints[i] - normal * pullAlignment);
      if (abs(uPressAmounts[i]) > 0.00001) {
        float alignment = clamp(dot(normal, uPressPoints[i]), -1.0, 1.0);
        vec4 shape = uPressShapes[i];
        vec3 tangent = uPressTangents[i];
        vec3 bitangent = cross(uPressPoints[i], tangent);
        vec3 axisX = cos(shape.w) * tangent + sin(shape.w) * bitangent;
        vec3 axisY = cross(uPressPoints[i], axisX);
        float x = dot(normal, axisX);
        float y = dot(normal, axisY);
        vec3 tangentX = axisX - normal * x;
        vec3 tangentY = axisY - normal * y;
        float metric = max(0.0, 1.0 - alignment + 0.5 * ((shape.z - 1.0) * x * x + (1.0 / shape.z - 1.0) * y * y));
        // A rotated, gently irregular footprint makes each new press feel organic.
        float contour = 1.0 + 0.16 * sin(6.0 * x + shape.w) * sin(5.0 * y - shape.w);
        vec3 contourGradient = 0.96 * cos(6.0 * x + shape.w) * sin(5.0 * y - shape.w) * tangentX
            + 0.8 * sin(6.0 * x + shape.w) * cos(5.0 * y - shape.w) * tangentY;
        vec3 footprintGradient = uPressPoints[i] - normal * alignment
            - (shape.z - 1.0) * x * tangentX - (1.0 / shape.z - 1.0) * y * tangentY;
        float influence = exp(-shape.y * metric * contour);
        float depth = shape.x * uPressAmounts[i] * influence;
        indentation += abs(depth);
        dentDisplacement += uPressDirections[i] * depth;
        dentGradient += depth * shape.y * (footprintGradient * contour - metric * contourGradient)
            * max(0.0, -dot(normal, uPressDirections[i]));
      }
    }
    // Cap overlapping contacts to avoid collapsing or inverting the surface.
    float pressureLimit = min(1.0, 0.38 / max(indentation, 0.0001));
    float stretchLimit = min(1.0, 0.32 / max(length(stretchDisplacement), 0.0001));
    vNormal = normalize(normal + (dentGradient * pressureLimit + stretchGradient * stretchLimit) / max(length(pos), 0.5));
    // Push into the screen along the contact ray, keeping the dent under the cursor.
    pos += dentDisplacement * pressureLimit;
    pos += stretchDisplacement * stretchLimit;
    vSurfaceDirection = normal;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
  }  
`;
// fin vertext shader test

// fragment Shader test 
const fragmentShader = `
  varying vec3 vNormal;
  uniform float uColorShift;
  
  void main() {
    // Keep the original palette at rest, with a gentle hue variation on input.
    vec3 color = mix(vNormal, vNormal.zxy, 0.28 * uColorShift);
    gl_FragColor = vec4(color, 1.0);
  }  
`;

// fin fragment shader test 
const settings = {
  speed: 0.2,
//   density: 1.5,
  density: 2,
  strength: 0.21,
  frequency: 5.0,
  amplitude: 6.0,
};


/**
 * Debug
 */
// const gui = new dat.GUI()

const parameters = {
    materialColor: '#ffeded'
}

// gui
//     .addColor(parameters, 'materialColor')
//     .onChange(() => {
//         material.color.set(parameters.materialColor)
//         particlesMaterial.color.set(parameters.materialColor)
// })

// const folder1 = gui.addFolder('Noise');
// const folder2 = gui.addFolder('Rotation');
// folder1.add(settings, 'speed', 0.1, 1, 0.01);
// folder1.add(settings, 'density', 0, 10, 0.01);
// folder1.add(settings, 'strength', 0, 2, 0.01);
// folder2.add(settings, 'frequency', 0, 10, 0.1);
// folder2.add(settings, 'amplitude', 0, 10, 0.1);


/**
 * Base
 */
// Canvas
const canvas = document.querySelector('canvas.webgl')

// Scene
const scene = new THREE.Scene()

scene.background = new THREE.Color( 0xffffff );

/**
 * Test cube
 */
// const cube = new THREE.Mesh(
//     new THREE.BoxGeometry(1, 1, 1),
//     new THREE.MeshBasicMaterial({ color: '#ff0000' })
// )
// scene.add(cube)

/**
 * Objects
 */
// Textures 
const textureLoader = new THREE.TextureLoader()
const gradientTexture = textureLoader.load('textures/gradients/3.jpg')
gradientTexture.magFilter = THREE.NearestFilter

// material
const material = new THREE.MeshToonMaterial({
    // color: parameters.materialColor, 
    color: 0x3a88fe, 
    gradientMap: gradientTexture
    
})

// Gradient de couleur theme jour ok 
const material1 = new THREE.MeshNormalMaterial();


// Pour theme sombre ok 
const material2 = new THREE.MeshPhongMaterial();
material2.shininess = 100
material2.specular = new THREE.Color(0x1188ff)
material2.opacity = 1
// material2.envMap = environmentMapTexture

// Thème sombre ok 
const material3 = new THREE.MeshStandardMaterial();
material3.metalness = 0.45
material3.roughness = 0.65

const material4 = new THREE.MeshLambertMaterial();

const material5 = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uSpeed: { value: settings.speed },
        uNoiseDensity: { value: settings.density },
        uNoiseStrength: { value: settings.strength },
        uReaction: { value: 0 },
        uReactionTime: { value: 0 },
        uColorShift: { value: 0 },
        uPressPoints: { value: Array.from({ length: MAX_SURFACE_PRESSES }, () => new THREE.Vector3(0, 0, 1)) },
        uPressDirections: { value: Array.from({ length: MAX_SURFACE_PRESSES }, () => new THREE.Vector3(0, 0, -1)) },
        uPressShapes: { value: Array.from({ length: MAX_SURFACE_PRESSES }, () => new THREE.Vector4(0.34, 24, 1, 0)) },
        uPressTangents: { value: Array.from({ length: MAX_SURFACE_PRESSES }, () => new THREE.Vector3(1, 0, 0)) },
        uPressStretches: { value: Array.from({ length: MAX_SURFACE_PRESSES }, () => new THREE.Vector3()) },
        uPressAmounts: { value: new Float32Array(MAX_SURFACE_PRESSES) },
        // uFrequency: { value: settings.frequency },
        // uAmplitude: { value: settings.amplitude },
      },
    //   wireframe: true,
});


// Meshes
const objectsDistance = 4
// Donut
const mesh1 = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.4, 16, 60),
    material1
)

const mesh2 = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.4, 16, 60),
    material1
)

const mesh3 = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.4, 16, 60),
    material1
)

const mesh4 = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.5, 16, 60),
    material1
)

// // Cone
// const mesh2 = new THREE.Mesh(
//     new THREE.ConeGeometry(1, 2, 32),
//     material1
// )

// // TorusKnot
// const mesh3 = new THREE.Mesh(
//     new THREE.TorusKnotGeometry(0.8, 0.35, 100, 16),
//     material1
// )

// // Dodecahedron
// const mesh4 = new THREE.Mesh(
//     new THREE.DodecahedronGeometry(),
//     material1
// )

// // Octahedron
// const mesh5 = new THREE.Mesh(
//     new THREE.OctahedronGeometry(),
//     material2
// )

// Sphere 
const mesh6 = new THREE.Mesh(
    // new THREE.SphereGeometry( 24, 6, 17 ), 
    // material1
    new THREE.IcosahedronBufferGeometry(1, 64),
    material5 
)

mesh1.position.y = - objectsDistance * -0.4
mesh2.position.y = - objectsDistance * -0.7
mesh3.position.y = - objectsDistance * 0.7
mesh4.position.y = - objectsDistance * 0.6
mesh6.position.z = 2.19

mesh1.position.x = 4.4
mesh2.position.x = -3.48
mesh3.position.x = 3.03
mesh4.position.x = -3.85

// mesh1.position.y = 1.93
// mesh2.position.y = 2.17
// mesh3.position.y = -2.5
// mesh4.position.y = -4.22


// gui.add(mesh6.position, 'x').min(-20).max(20).step(0.01).name('TorusKnot position x')
// gui.add(mesh6.position, 'y').min(-20).max(20).step(0.01).name('TorusKnot position y')
// gui.add(mesh6.position, 'z').min(-60).max(20).step(0.01).name('TorusKnot position z')

scene.add(mesh1, mesh2, mesh3, mesh4,  mesh6 )

const sectionMeshes = [ mesh1, mesh2, mesh3, mesh4, mesh6 ]

// console.log(sectionMeshes[4]);

// const folder3 = gui.addFolder('mesh1')

// position
// folder3.add(mesh1.position, 'y', -5, 5, 0.01);
// folder3.add(mesh1.position, 'y', -5, 5, 0.01);
// folder3.add(mesh1.position, 'z', -5, 5, 0.01);

// rotation
// const folder31 = gui.addFolder('mesh1 ratation')
// folder31.add(mesh1.ratation, 'x', -5, 5, 0.01);
// folder31.add(mesh1.ratation, 'y', -5, 5, 0.01);



// position
// const folder4 = gui.addFolder('mesh2 position')
// folder4.add(mesh2.position, 'y', -5, 5, 0.01);
// folder4.add(mesh2.position, 'y', -5, 5, 0.01);
// folder4.add(mesh2.position, 'z', -5, 5, 0.01);

// position
// const folder5 = gui.addFolder('mesh3 posiiton')
// folder5.add(mesh3.position, 'y', -5, 5, 0.01);
// folder5.add(mesh3.position, 'y', -5, 5, 0.01);
// folder5.add(mesh3.position, 'z', -5, 5, 0.01);

// position
// const folder6 = gui.addFolder('mesh4')
// folder6.add(mesh4.position, 'y', -5, 5, 0.01);
// folder6.add(mesh4.position, 'y', -5, 5, 0.01);
// folder6.add(mesh4.position, 'z', -5, 5, 0.01);

/**
* Particles
*/
// Geometry
const particlesCount = 300
const positions = new Float32Array(particlesCount * 3 )

for( let i = 0; i < particlesCount; i++){
    positions[i * 3 + 0 ] = (Math.random() - 0.5) * 10
    positions[i * 3 + 1 ] = objectsDistance * 0.5 - Math.random() * objectsDistance * sectionMeshes.length
    positions[i * 3 + 2 ] = (Math.random() - 0.5) * 10
}

const particlesGeometry = new THREE.BufferGeometry()
particlesGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))

// Material 
// Ta have round particles 
function createCircleTexture(color, size) {
  var matCanvas = document.createElement('canvas');
  matCanvas.width = matCanvas.height = size;
  var matContext = matCanvas.getContext('2d');
  // create texture object from canvas.
  var texture = new THREE.Texture(matCanvas);
  // Draw a circle
  var center = size / 2;
  matContext.beginPath();
  matContext.arc(center, center, size/2, 0, 2 * Math.PI, false);
  matContext.closePath();
  matContext.fillStyle = color;
  matContext.fill();
  // need to set needsUpdate
  texture.needsUpdate = true;
  // return a texture made from the canvas
  return texture;
}

// Particles material with round particles function ( createCircleTexture )
const particlesMaterial = new THREE.PointsMaterial({
    // color: parameters.materialColor, 
    // color: 0x000000,
    // sizeAttenuation: true, 
    // size: 0.04
    map: createCircleTexture('#ffffff', 256),
    color: '#000000',
    size: 0.05,
    transparent: true,
    depthWrite: false
})

// Points
const particles = new THREE.Points(particlesGeometry, particlesMaterial)
scene.add(particles)

/**
* Lights
*/
const directionalLight = new THREE.DirectionalLight('#ffffff', 1)
directionalLight.position.set(1, 1, 0)
scene.add(directionalLight)

/**
 * Sizes
 */
const canvas3D = document.querySelector(".canvas3D");

// The CSS container is the source of truth at every viewport size.
const sizes = {
    width: Math.max(1, canvas3D.clientWidth),
    height: Math.max(1, canvas3D.clientHeight)
}

/**
 * Camera
 */
// Group 
const cameraGroup = new THREE.Group()
scene.add(cameraGroup)

// Base camera
const camera = new THREE.PerspectiveCamera(35, sizes.width / sizes.height, 0.1, 100)
camera.position.z = 6
cameraGroup.add(camera)

/**
 * Renderer
 */
const renderer = new THREE.WebGLRenderer({
    canvas: canvas, 
    alpha: true
})
function resizeScene() {
    sizes.width = Math.max(1, canvas3D.clientWidth)
    sizes.height = Math.max(1, canvas3D.clientHeight)
    camera.aspect = sizes.width / sizes.height
    // Keep the central sculpture in frame on narrow screens.
    camera.position.z = 2.19 + 3.81 / Math.min(1, camera.aspect)
    camera.updateProjectionMatrix()
    renderer.setSize(sizes.width, sizes.height, false)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
}

resizeScene()
new ResizeObserver(resizeScene).observe(canvas3D)
window.addEventListener('resize', resizeScene)

// Parallax uses the canvas bounds, rather than the whole document.
const cursor = { x: 0, y: 0 }
window.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || reducedMotion.matches) return
    const bounds = canvas.getBoundingClientRect()
    cursor.x = Math.max(-0.5, Math.min(0.5, (event.clientX - bounds.left) / bounds.width - 0.5))
    cursor.y = Math.max(-0.5, Math.min(0.5, (event.clientY - bounds.top) / bounds.height - 0.5))
})
function resetParallax() {
    cursor.x = 0
    cursor.y = 0
}
window.addEventListener('blur', resetParallax)
document.documentElement.addEventListener('pointerleave', resetParallax)
reducedMotion.addEventListener('change', resetParallax)

// Test the central sculpture in canvas coordinates, including after scrolling
// or resizing. A base sphere avoids raycasting its dense, shader-deformed mesh.
const reaction = createSculptureReaction()
const surfacePresses = createSculpturePresses()
const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()
const localRay = new THREE.Ray()
const inverseWorld = new THREE.Matrix4()
mesh6.geometry.computeBoundingSphere()
const restPosition = mesh6.position.clone()
const restScale = mesh6.scale.clone()
let hoveringSculpture = false
let lastHoverReaction = -Infinity
let sculpturePress = null

function surfaceBounds(event) {
    const target = document.elementFromPoint(event.clientX, event.clientY) || event.target
    if (target instanceof Element && target.closest('a, button, input, select, textarea')) return null
    const bounds = canvas.getBoundingClientRect()
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) return null
    return bounds
}

function updateSurfaceRay(event, bounds) {
    pointer.set(
        (event.clientX - bounds.left) / bounds.width * 2 - 1,
        -(event.clientY - bounds.top) / bounds.height * 2 + 1
    )
    camera.updateWorldMatrix(true, false)
    mesh6.updateWorldMatrix(true, false)
    raycaster.setFromCamera(pointer, camera)
    inverseWorld.copy(mesh6.matrixWorld).invert()
    localRay.copy(raycaster.ray).applyMatrix4(inverseWorld)
}

function hitsSculpture(event) {
    const bounds = surfaceBounds(event)
    if (!bounds) return false
    updateSurfaceRay(event, bounds)
    return localRay.intersectsSphere(mesh6.geometry.boundingSphere)
}

// Pick the visible, deformed surface rather than an undeformed sphere. This
// one-pixel render encodes the original surface direction at the contact point.
// It runs on presses and held drags; hover keeps its inexpensive sphere test.
const pickTarget = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    stencilBuffer: false
})
const pickScene = new THREE.Scene()
const pickCamera = camera.clone()
const pickMesh = new THREE.Mesh(mesh6.geometry, new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: `
        varying vec3 vSurfaceDirection;
        void main() {
            gl_FragColor = vec4(normalize(vSurfaceDirection) * 0.5 + 0.5, 1.0);
        }
    `,
    uniforms: material5.uniforms,
    toneMapped: false
}))
pickMesh.matrixAutoUpdate = false
pickMesh.frustumCulled = false
pickScene.add(pickMesh)
const pickPixel = new Uint8Array(4)
const previousClearColor = new THREE.Color()

function pickSculpture(event) {
    const bounds = surfaceBounds(event)
    if (!bounds) return null
    updateSurfaceRay(event, bounds)
    pickCamera.copy(camera, false)
    pickCamera.matrixAutoUpdate = false
    pickCamera.matrix.copy(camera.matrixWorld)
    pickCamera.matrixWorldNeedsUpdate = true
    pickCamera.setViewOffset(
        canvas.width, canvas.height,
        Math.min(canvas.width - 1, Math.floor((event.clientX - bounds.left) / bounds.width * canvas.width)),
        Math.min(canvas.height - 1, Math.floor((event.clientY - bounds.top) / bounds.height * canvas.height)),
        1, 1
    )
    pickMesh.matrix.copy(mesh6.matrixWorld)
    pickMesh.matrixWorldNeedsUpdate = true
    const previousTarget = renderer.getRenderTarget()
    const previousAlpha = renderer.getClearAlpha()
    renderer.getClearColor(previousClearColor)
    try {
        renderer.setRenderTarget(pickTarget)
        renderer.setClearColor(0x000000, 0)
        renderer.clear()
        renderer.render(pickScene, pickCamera)
        renderer.readRenderTargetPixels(pickTarget, 0, 0, 1, 1, pickPixel)
    } finally {
        renderer.setRenderTarget(previousTarget)
        renderer.setClearColor(previousClearColor, previousAlpha)
    }
    if (pickPixel[3] === 0) return null
    return {
        point: new THREE.Vector3(
            pickPixel[0] / 255 * 2 - 1,
            pickPixel[1] / 255 * 2 - 1,
            pickPixel[2] / 255 * 2 - 1
        ).normalize(),
        direction: localRay.direction.clone()
    }
}

function activateSculpture(contact) {
    const now = performance.now() / 1000
    reaction.trigger(REACTION_STRENGTH.click, now)
    if (contact) surfacePresses.trigger(contact.point, now, contact.direction)
}

function activateSculptureFromKeyboard() {
    const bounds = canvas.getBoundingClientRect()
    activateSculpture(pickSculpture({
        target: canvas3D,
        clientX: bounds.left + bounds.width / 2,
        clientY: bounds.top + bounds.height / 2
    }))
}

let ignoredNativeClick = null

function finishSculpturePress(event) {
    const press = sculpturePress
    if (!press) return
    sculpturePress = null
    surfacePresses.release(press.handle, performance.now() / 1000)
    document.documentElement.classList.remove('sculpture-dragging')
    if (canvas3D.hasPointerCapture(press.pointerId)) canvas3D.releasePointerCapture(press.pointerId)
    if (event?.type === 'pointerup') {
        ignoredNativeClick = { x: event.clientX, y: event.clientY, until: performance.now() + 500 }
    }
}

// Coalesce pointer events and update the contact at most 30 times per second.
// A spring follows these targets at display frame rate without velocity jumps.
function updateSculptureDrag(now) {
    const press = sculpturePress
    if (!press || now - press.lastPick < 1 / 30) return
    const delta = now - press.lastPick
    press.lastPick = now
    const contact = pickSculpture({ target: canvas3D, clientX: press.x, clientY: press.y })
    const drag = new THREE.Vector3()
    let speed = 0
    if (contact) {
        // Convert displacement from the initial press into sculpture coordinates.
        // Screen displacement avoids stretching from idle rotation alone.
        const distance = camera.getWorldPosition(new THREE.Vector3()).distanceTo(mesh6.getWorldPosition(new THREE.Vector3()))
        const unitsPerPixel = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / canvas.getBoundingClientRect().height
        speed = Math.hypot(press.x - press.sampleX, press.y - press.sampleY) * unitsPerPixel / delta
        drag.set((press.x - press.startX) * unitsPerPixel, (press.startY - press.y) * unitsPerPixel, 0)
            .applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()))
            .applyMatrix3(new THREE.Matrix3().setFromMatrix4(inverseWorld))
    }
    press.sampleX = press.x
    press.sampleY = press.y
    surfacePresses.move(press.handle, contact?.point || null, now, contact?.direction, drag, speed)
    hoveringSculpture = Boolean(contact)
}

document.addEventListener('pointermove', (event) => {
    if (sculpturePress && event.pointerId === sculpturePress.pointerId) {
        if (event.pointerType === 'mouse' && !(event.buttons & 1)) {
            finishSculpturePress()
        } else {
            sculpturePress.x = event.clientX
            sculpturePress.y = event.clientY
            return
        }
    }
    if (event.pointerType === 'touch') return
    const hovering = hitsSculpture(event)
    const now = performance.now() / 1000
    if (hovering && !hoveringSculpture && now - lastHoverReaction > 0.6) {
        reaction.trigger(REACTION_STRENGTH.hover, now)
        lastHoverReaction = now
    }
    hoveringSculpture = hovering
}, { passive: true })

document.addEventListener('pointerdown', (event) => {
    ignoredNativeClick = null
    if (!event.isPrimary) {
        finishSculpturePress()
        return
    }
    if (event.button !== 0 || sculpturePress) return
    const contact = pickSculpture(event)
    if (!contact) return
    const now = performance.now() / 1000
    const handle = surfacePresses.begin(contact.point, now, contact.direction)
    if (handle === null) return
    sculpturePress = {
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        handle,
        x: event.clientX,
        y: event.clientY,
        startX: event.clientX,
        startY: event.clientY,
        sampleX: event.clientX,
        sampleY: event.clientY,
        lastPick: now
    }
    hoveringSculpture = true
    reaction.trigger(REACTION_STRENGTH.click, now)
    document.documentElement.classList.add('sculpture-dragging')
    // Capture also covers presses that start on the overlaid headings.
    try { canvas3D.setPointerCapture(event.pointerId) } catch { /* Synthetic or already-cancelled pointer. */ }
    if (event.pointerType !== 'touch' && event.cancelable) event.preventDefault()
}, { passive: false })

document.addEventListener('pointerup', (event) => {
    if (sculpturePress?.pointerId === event.pointerId) finishSculpturePress(event)
}, { passive: true })

document.addEventListener('pointercancel', (event) => {
    if (sculpturePress?.pointerId === event.pointerId) finishSculpturePress()
})
canvas3D.addEventListener('lostpointercapture', (event) => {
    if (sculpturePress?.pointerId === event.pointerId) finishSculpturePress()
})

// Only a gesture that starts on the actual sculpture takes over touch scrolling.
// Blank canvas areas and links retain their normal browser gestures.
for (const type of ['touchstart', 'touchmove']) {
    document.addEventListener(type, (event) => {
        if (event.touches.length > 1) finishSculpturePress()
        else if (sculpturePress?.pointerType === 'touch' && event.cancelable) event.preventDefault()
    }, { passive: false })
}

document.addEventListener('dragstart', (event) => {
    if (sculpturePress) event.preventDefault()
})

// Releasing a captured drag over a link must not activate that link.
document.addEventListener('click', (event) => {
    if (event.detail > 0 && ignoredNativeClick && performance.now() < ignoredNativeClick.until &&
        Math.hypot(event.clientX - ignoredNativeClick.x, event.clientY - ignoredNativeClick.y) < 4) {
        ignoredNativeClick = null
        event.preventDefault()
        event.stopPropagation()
    }
}, true)

document.addEventListener('click', (event) => {
    if (event.detail === 0 && event.target === canvas3D) activateSculptureFromKeyboard()
})

canvas3D.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        if (!event.repeat) activateSculptureFromKeyboard()
    }
})
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') finishSculpturePress()
})

function resetSculptureHover() {
    hoveringSculpture = false
    finishSculpturePress()
}
document.documentElement.addEventListener('pointerleave', resetSculptureHover)
window.addEventListener('resize', resetSculptureHover)
window.addEventListener('blur', () => {
    resetSculptureHover()
    reaction.reset()
    surfacePresses.reset()
})
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        resetSculptureHover()
        reaction.reset()
        surfacePresses.reset()
    }
})

// A single theme state keeps the canvas, labels and controls consistent.
const backgroundButton = document.querySelector('#change-background')
backgroundButton.addEventListener('click', () => {
    const isDark = document.body.classList.toggle('theme-dark')
    backgroundButton.setAttribute('aria-pressed', String(isDark))
    backgroundButton.setAttribute('aria-label', isDark ? 'Activer le thème clair' : 'Activer le thème sombre')
    scene.background.set(isDark ? '#111111' : '#ffffff')
    particlesMaterial.color.set(isDark ? '#ffffff' : '#000000')
})


/**
 * Animate
 */
const clock = new THREE.Clock()
let previousTime = 0

const tick = () =>
{
    const elapsedTime = clock.getElapsedTime()
    const deltaTime = reducedMotion.matches ? 0 : Math.min(elapsedTime - previousTime, 0.05)
    previousTime = elapsedTime

    // Animate Camera 

    const parallaxX = cursor.x * 0.5
    const parallaxY = - cursor.y * 0.5

    cameraGroup.position.x += (parallaxX - cameraGroup.position.x ) * 4 * deltaTime
    cameraGroup.position.y += (parallaxY - cameraGroup.position.y ) * 4 * deltaTime

    // Animate meshes
    for(const mesh of sectionMeshes){
        // mesh.rotation.x += deltaTime * 0.1
        mesh.rotation.z += deltaTime * 0.03
        mesh.rotation.x += deltaTime * 0.02
    }

    sectionMeshes[4].rotation.x += deltaTime * 0.06
    sectionMeshes[4].rotation.z += deltaTime * 0.05

    const { amount, bounce } = reaction.sample(performance.now() / 1000)
    const movement = reducedMotion.matches ? 0 : bounce
    material5.uniforms.uReaction.value = reducedMotion.matches ? 0 : amount
    material5.uniforms.uReactionTime.value = elapsedTime
    material5.uniforms.uColorShift.value = amount
    surfacePresses.sample(performance.now() / 1000).forEach((press, index) => {
        material5.uniforms.uPressAmounts.value[index] = press && !reducedMotion.matches ? press.amount : 0
        const stretch = material5.uniforms.uPressStretches.value[index]
        if (press && !reducedMotion.matches) stretch.copy(press.stretch)
        else stretch.set(0, 0, 0)
        if (press) {
            material5.uniforms.uPressPoints.value[index].copy(press.point)
            material5.uniforms.uPressDirections.value[index].copy(press.direction)
            material5.uniforms.uPressTangents.value[index].copy(press.tangent)
            material5.uniforms.uPressShapes.value[index].set(
                press.shape.depth, press.shape.falloff, press.shape.aspect, press.shape.angle
            )
        }
    })
    mesh6.position.y = restPosition.y + movement * 0.09
    mesh6.scale.set(
        restScale.x * (1 + movement * 0.055),
        restScale.y * (1 - movement * 0.075),
        restScale.z * (1 + movement * 0.035)
    )

    updateSculptureDrag(performance.now() / 1000)

    // Render
    renderer.render(scene, camera)


    // Call tick again on the next frame
    window.requestAnimationFrame(tick)
}

tick()
