const getPoint = (value, property) => {
  if (!Array.isArray(value) || value.length !== 2) {
    throw new TypeError(`renPath expected ${property} to be a [x, y] array`)
  }

  const [x, y] = value

  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new TypeError(`renPath expected ${property} to contain finite numbers`)
  }

  return [x, y]
}

const formatPoint = ([x, y]) => `${x} ${y}`

const getHandlePoint = (anchor, handle, property) => {
  if (!handle) return anchor

  const [anchorX, anchorY] = anchor
  const [handleX, handleY] = getPoint(handle, property)

  return [anchorX + handleX, anchorY + handleY]
}

const normalizeSegment = (segment, property) => {
  if (!segment || typeof(segment) !== 'object') {
    throw new TypeError('renPath expected each item to be an object')
  }

  const normalized = {
    p: getPoint(segment.p, `${property}.p`)
  }

  if (segment.inT !== undefined) normalized.inT = getPoint(segment.inT, `${property}.inT`)
  if (segment.outT !== undefined) normalized.outT = getPoint(segment.outT, `${property}.outT`)

  return normalized
}

const normalizeSegments = (points) => {
  if (!Array.isArray(points)) {
    throw new TypeError('renPath expected points to be an array')
  }

  return points.map((segment, index) => normalizeSegment(segment, `points[${index}]`))
}

const serializePath = (points) => {
  if (points.length === 0) return ''

  return points.reduce((path, segment, index) => {
    const point = segment.p

    if (index === 0) return `M ${formatPoint(point)}`

    const previous = points[index - 1]
    const outT = formatPoint(getHandlePoint(previous.p, previous.outT, `points[${index - 1}].outT`))
    const inT = formatPoint(getHandlePoint(point, segment.inT, `points[${index}].inT`))

    return `${path} C ${outT}, ${inT}, ${formatPoint(point)}`
  }, '')
}

const resolvePathElement = (pathElement) => {
  if (!pathElement) return undefined
  if (typeof(pathElement.setAttribute) === 'function') return pathElement
  if (pathElement.node && typeof(pathElement.node.setAttribute) === 'function') return pathElement.node

  throw new TypeError('PathCords expected pathElement to be a path node or an object containing a node')
}

class PathCords {

  constructor(points = [], pathElement) {
    this._points = normalizeSegments(points)
    this._pathElement = resolvePathElement(pathElement)
    this.string = ''
    this._sync()
  }

  get points() {
    return this._points.map((segment) => ({
      p: [...segment.p],
      ...(segment.inT ? { inT: [...segment.inT] } : {}),
      ...(segment.outT ? { outT: [...segment.outT] } : {})
    }))
  }

  _sync() {
    this.string = serializePath(this._points)
    if (this._pathElement) this._pathElement.setAttribute('d', this.string)
    return this
  }

  setPathElement(pathElement) {
    this._pathElement = resolvePathElement(pathElement)
    return this._sync()
  }

  addPoint(point, index = this._points.length) {
    if (!Number.isInteger(index) || index < 0 || index > this._points.length) {
      throw new RangeError('PathCords.addPoint expected index to be within the path bounds')
    }

    this._points.splice(index, 0, normalizeSegment(point, `points[${index}]`))

    return this._sync()
  }

  updatePoint(index, point) {
    if (!Number.isInteger(index) || index < 0 || index >= this._points.length) {
      throw new RangeError('PathCords.updatePoint expected an existing point index')
    }

    if (!point || typeof(point) !== 'object') {
      throw new TypeError('PathCords.updatePoint expected point to be an object')
    }

    const current = this._points[index]
    const nextPoint = {
      ...point,
      p: point.p === undefined ? current.p : point.p,
      inT: point.inT === undefined ? current.inT : point.inT,
      outT: point.outT === undefined ? current.outT : point.outT
    }

    this._points[index] = normalizeSegment(nextPoint, `points[${index}]`)

    return this._sync()
  }

  deletePoint(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this._points.length) {
      throw new RangeError('PathCords.deletePoint expected an existing point index')
    }

    this._points.splice(index, 1)

    return this._sync()
  }

  toString() {
    return this.string
  }

  valueOf() {
    return this.string
  }

  [Symbol.toPrimitive]() {
    return this.string
  }

}

export default {

PathCords,

setCustomProps(doc, props) {
  for (let key in props) {
    doc.documentElement.style.setProperty(`--${key}`, props[key])
  }
},

// Calculates the angle (in degrees) between two points: each argument is a [x, y] array
getAngle(point1, point2) {
  const [[x1, y1], [x2, y2]] = [point1, point2];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const radians = Math.atan2(dy, dx);
  const degrees = radians * (180 / Math.PI);
  return { degrees, radians };
},

// Generates an svg path's data attribute
renPath(pathElement, points) {
  return new PathCords(points, pathElement)
}
  
}