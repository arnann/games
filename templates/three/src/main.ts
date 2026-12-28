import {
  BoxGeometry,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three'
import game from '../game.json'
import { start } from './game'

start(game, (target) => {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.setSize(400, 400, false)
  target.append(renderer.domElement)
  const scene = new Scene()
  const camera = new PerspectiveCamera(45, 1, 0.1, 10)
  camera.position.z = 2.6
  const light = new DirectionalLight(0xffffff, 2)
  light.position.set(3, 5, 4)
  const cube = new Mesh(new BoxGeometry(), new MeshStandardMaterial({ color: 0x67ebce }))
  cube.rotation.set(0.5, 0.6, 0)
  scene.add(cube, light, new HemisphereLight(0xffffff, 0x7777ff, 1.6))
  renderer.render(scene, camera)
  target.addEventListener('click', () => {
    cube.rotation.y += 0.35
    renderer.render(scene, camera)
  })
})
