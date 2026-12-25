import * as T from 'three'
// Render the actual moving rings twice in pool space. Both projectors sample
// the same moving model, including its gems and the open state of the crown.
export function caustics(renderer, scene, u) {
  const star = scene.getObjectByName('The Wyrm’s Orrery')
  star.traverse((o) => {
    if (o.name !== 'Starburst') o.layers.enable(2)
  })
  const black = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })
  const cams = [0, 1].map((i) => {
    const camera = new T.OrthographicCamera(-3.72, 3.72, 3.72, -3.72, 0.1, 50)
    camera.layers.set(2)
    camera.up.set(0, 0, -1)
    const target = new T.WebGLRenderTarget(384, 384, { type: i ? T.UnsignedByteType : T.HalfFloatType })
    const id = i ? 'castShade' : 'mirror'
    u[id] = { value: target.texture }
    let mat = new T.Matrix4()
    u[id + 'Mat'] = { value: mat }
    return { camera, mat, target }
  })
  return (a) => {
    for (let i = 0; i < 2; i++) {
      const { camera, mat, target } = cams[i]
      camera.position.set(16.02 + (i ? 5 : 0), i ? 22 : -22 * Math.cos(a), 9.32 + (i ? -7 : 22 * Math.sin(a)))
      camera.lookAt(16.02, 0, 9.32)
      camera.updateMatrixWorld()
      mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      scene.overrideMaterial = i ? black : null
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
    }
    scene.overrideMaterial = null
  }
}
