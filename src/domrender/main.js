class DOMRender {

pages = new Map()
root = `http://localhost:3000` // used when calling the request method

constructor(root) {

  if (root && typeof(root) === 'string') this.root = root

  try {

    document.domrender = this

    // identifies the current page endpoint
    let base = window.location.pathname.split('/').pop();
    if (base === '') base = 'home'

    return new Promise((res, rej) => {
      this.newPage(base)
      .then(page => {
        document[page.page] = page
        res(this)
      })
      .catch(err => {
        return console.error('Page creation failed: ', err)
      })
      
    })
    
  } catch (err) {
    return this
  }

}

forEachPage(fn) {
  if (typeof(fn) !== 'function') return this
  let index = 0
  for (let [key, value] of this.pages) {
    index++
    fn(value, key, index)
  }
  return this
}

async newPage(pageId) {

  // error handeling
  if (typeof(pageId) !== 'string') {
    return console.error('Page id have to be a string')
  }
  
  // creates new instance of DOMPage
  const newPage = await new DOMPage(pageId)
  this.pages.set(pageId, newPage)
  return newPage
}

// server exclusive
async server(port, endpoints) {

if (!port || typeof(port) !== 'number') {
  return console.error(`Port number wasn't specified when calling server() with root: ${this.root}`)
}

this.port = port
endpoints = {...endpoints, ...Object.fromEntries(this.pages)};

import('http')
.then(async v => {

  const { basename, extname } = await import('path')
  const { existsSync, readFileSync, statSync } = await import('fs');
  const mime = await import('mime-types')
  
  v.createServer((request, response) => {

    const filepath = request.url === '/' ? './home' : '.' + request.url;
    const [ext, base] = [extname(filepath), basename(filepath)]
    let pointer = endpoints ? endpoints[base] : undefined;
    if (base === 'domrender' && request.method === 'GET') {
      try {
        const page = this.pages.get(request.headers.page)
        let els = JSON.parse(request.headers.for) // parsses the array
        const serEls = els.map(el => { return page.get(el)._serialize() }) // finds each element in array and serialize it

        pointer = {data: JSON.stringify(serEls), mime: 'application/jason'}

      } catch (err) {
        console.log(err)
        console.log(`Request for ${request.headers.for} failed.`)
        pointer = {data: `${err.name}: ${err.message}`, mime: 'plain/text'}
      }
    }
    
    new Promise( async (res, rej) => {
      
      // check if the base of the filepath is pointing to a valid page end point
      if (pointer) {
        if (pointer instanceof DOMPage) pointer = {data: pointer.string(), mime: 'text/html'}
        if (typeof(pointer) === 'function') {

          const extData = (stream) => {
            const body = []
            stream.on('data', chunk => {
              body.push(chunk)
            })

            return new Promise((res, rej) => {

              stream.on('end', () => {
              res(Buffer.concat(body))
              })
              stream.on('error', err => {
                rej(err)
              })

            })
          }

          let data
          try {
            data = await extData(request);
          } catch (err) {
            rej(err)
          }

          pointer = pointer(data)
        }
        return res(pointer)
      }
      
      // checks to see if the filepath points to a valid exsisting file
      try {
        if (!request.headers.referer) throw new Error('Invalid')
          existsSync(filepath); !statSync(filepath).isDirectory()
        return res({data: readFileSync(filepath), mime: mime.contentType(ext)})
      } catch (err) {
        return rej(err)
      }
      
    })
    .then(async v => {
      if (typeof(v.data) === 'function') v.data = v.data()
      v.data = v.data instanceof Promise ? await v.data : v.data;
      response.writeHead(200, {"content-type": v.mime})
      response.end(v.data)
    })
    .catch(err => {
      response.writeHead(404, {"content-type": "text/plain",})
      response.end(`request: ${filepath}, reason: ${err}`)
    })

  }).listen(this.port)
})
.catch(err => {
  console.error(`${err.name}: ${err.message}`)
})

}

// client exclusive
request(element) {

  // identifies the current page endpoint
  let base = window.location.pathname.split('/').pop();
  if (base === '') base = 'home'

  const curPage = this.pages.get(base);

  element = Array.isArray(element) ? element : [element]
  const filterElements = element.filter(el => {
    return !curPage.get(el)
  }) // filters the array so that only elements that doesn't exsist yet is actually requested for

  if (filterElements.length === 0) return new Promise((res, rej) => {
    res(element.map(el => curPage.get(el)))
  }) // if all the requested elements already exsist we return early preventing an unnessasary request

  const xml = new XMLHttpRequest()
  xml.open('GET', this.root + '/domrender')
  xml.setRequestHeader('type', 'domrender')
  xml.setRequestHeader('page', base)
  xml.setRequestHeader('for', JSON.stringify(filterElements))

  try {
    if (!element) throw new Error(`Requested element wasn't provided`)
    xml.send()
  } catch (err) {
    return console.error(err.stack)
  }

  return new Promise((res, rej) => {
    xml.addEventListener('load', () => {

      const dataIn = JSON.parse(xml.response);

      try {

        Promise.all(dataIn.map(el => { return  this._parse(el) }))
        .then(v => {
          res(v)
        })
        .catch(err => {
          throw new Error('Could parse elements on client side: ', err)
        })
        
      } catch (err) {
        return rej(new Error(err))
      }
      
    })

  })
  
}

async _parse(data) {
  const parsedData = JSON.parse(data);

  const getPage = this.pages.get(parsedData.pageId);
  const newPage = getPage ? getPage : await this.newPage(parsedData.pageId);
  if (parsedData.pageFns) newPage._reconstructFns(parsedData.pageFns)

    try {
      document[`${parsedData.pageId}`] = newPage;
    } catch (err) {}

  const elCheck = newPage.get(parsedData.attrs.id)
  if (elCheck) return elCheck

  // Helper function to recursively reconstruct elements
  const reconstruct = (elData) => {
    const { tag, attrs, childElements, parent, inner, events } = elData;
    const el = newPage.make(tag, attrs);
    if (events) el.events = events
    if (inner) el.content(inner)
    el._reconstructEvents();
    if (parent && newPage.get(parent)) el.parent = newPage.get(parent)
    if (childElements && Object.keys(childElements).length > 0) {
      const children = Object.values(childElements).map(childData => reconstruct(childData));
      el.add(children);
    }
    return el;
  };

  return reconstruct(parsedData);
}

}

class DOMPage {

doc
archive = new Map()

constructor(id) {

this.page = id;

return new Promise(async (res, rej) => {
  import('jsdom')
  .then(jsdom => {
    const { JSDOM } = jsdom;
    this.dom = new JSDOM()
    this.doc = this.dom.window.document
    res(this);
  })
  .catch(err => {
    this.doc = document
    res(this)
  })
})
  
}

make(tag, attrs = {}) {
  // If the first argument is an array, create multiple elements
  if (Array.isArray(tag)) {
    return tag.map(item => this.make(item[0], item[1] || {}));
  }

  let id = attrs.id ? attrs.id : 'Element';
  let idCount = 0;
  for (let key of this.archive.keys()) {
    if (key.split('_')[0] === id) idCount++;
  }
  if (idCount) attrs.id = id + `_${idCount}`;
  else attrs.id = id;

  const newElement = new Element(tag, attrs, this);
  newElement.index = idCount
  this.archive.set(attrs.id, newElement);

  return newElement;
}

get(id, index) {
  return this.archive.get(index ? id + '_' + index : id)
}

delete(id) {
  let element = (id instanceof Element) ? id : this.archive.get(id);
  if (!element) return this
  if (element.parent) element.parent.childElements.delete(element.id)
  if (element.events) element.removeEvents()
  element.node.remove()
  element.node = null
  if (element && element.childElements && element.childElements.size > 0) {
    for (const childId of element.childElements.keys()) {
      this.delete(childId);
    }
  }
  this.archive.delete(element.id);
}

setFn(fnName, fn) {

  if (typeof(fnName) !== 'string' || typeof(fn) !== 'function') return console.error('Invaid arguments')
  if (!this.fn) this.fn = new Map()

  this.fn.set(fnName, fn)
  
}

_serializeFns() {
  if (!this.fn) return undefined

  const newObj = {};

  for (const [key, value] of this.fn) {
    newObj[key] = functionToString(value)
  }

  return JSON.stringify(newObj);
}

_reconstructFns(data) {
  if (!data) return undefined
  data = JSON.parse(data)
  this.fn = {}
  for (let key in data) {
    this.fn[key] = new Function(...data[key].args, data[key].body) 
  }
}

setCustomProps(props) {
  for (let key in props) {
    this.doc.documentElement.style.setProperty(`--${key}`, props[key])
  }
}

string() {
  return '<!DOCTYPE html>' + this.doc.documentElement.outerHTML
}
  
}

class Element {

childElements = new Map()

constructor(tag, attrs, node) {
  
  if (typeof(tag) !== 'string') return new Error(`Argument must be a string`)

  try {
    this.node = document.getElementById(attrs.id)
    if (!this.node) throw new Error('Failed to find HTMLElement')
  } catch (err) {
    const { HTMLUnknownElement } = node.dom ? node.dom.window : window;
    this.node = node.doc.createElement(tag)

    if (this.node instanceof HTMLUnknownElement) this.node = node.doc.createElementNS('http://www.w3.org/2000/svg', tag)
    
    for (let key in attrs) {
      this.node.setAttribute(key, attrs[key])
    }
  }

  this.id = attrs.id
  this.tag = tag
  this.pageId = node.page
  this.doc = node.doc
  this._DOMPage = node
  
}

add(el) {

  const addRecursive = (item) => {
    if (typeof item === 'function') {
      const result = item();
      if (Array.isArray(result)) {
        result.forEach(addRecursive);
      } else {
        addRecursive(result);
      }
    } else if (Array.isArray(item)) {
      item.forEach(addRecursive);
    } else {
      if (!(item instanceof Element)) return new Error('All items must be instances of Element');
      item.parent = this
      this.childElements.set(item.id, item);
      this.node.appendChild(item.node);
    }
  };

  addRecursive(el);
  return this;
}

place(node) {
  const el = (typeof(node) === 'string') ? this._DOMPage.get(node) : undefined;
  if (el) {
    el.add(this)
    this.parent = el
  } else if (!node && this.parent) {
    this.parent.node.appendChild(this.node)
  } else if (typeof(node) === 'string' && node === 'body' || node === 'head') {
    this.doc[node].appendChild(this.node)
  } else if (node instanceof Element) {
    node.node.appendChild(this.node)
    this.parent = node
  } else throw new Error('Invalid argument')
  return this
}

remove() {
  this.node.remove()
}

content(innerHTML) {
  if (typeof(innerHTML) !== 'string' && !this.inner) return console.error('Invalid argument')
  this.inner = innerHTML || this.inner
  this.node.innerHTML = this.inner
  return this
}

on(event, handle) {
  if (!this.events) this.events = [];
  this.node.addEventListener(event, handle)
  this.events.push({event: event, handle: handle})
  return this
}

removeEvents() {
  if (!this.events) return
  this.events.forEach(item => {
    this.node.removeEventListener(item.event, item.handle)
  })
  delete this.events
}

disableEvents() {
  if (!this.events) return
  this.events.forEach(item => {
    this.node.removeEventListener(item.event, item.handle)
  })
  this._disabled = true
}

enableEvents() {
  if (!this.events) return
  this.events.forEach(item => {
    this.node.addEventListener(item.event, item.handle)
  })
  this._disabled = false
}

forEach(fn) {
  const id = this.id.replace(/_.*$/, '');
  const els = [];

  let el
  for (let i = 0; el = this._DOMPage.get(id, i); i++) {
    els.push(fn(el, i))
  }

  return els
}

// server exclusive
_serialize() {
  // creates a copy of the Element object
  const newObj = { ...this };

  // extracts the attributes currently on the element
  const attrNames = this.node.getAttributeNames();
  newObj.attrs = {};
  attrNames.forEach(name => {
    newObj.attrs[name] = this.node.getAttribute(name);
  });

  // Event handles to objects
  if (this.events) {
    newObj.events = []
    this.events.forEach(item => {
      newObj.events.push({event: item.event, handle: functionToString(item.handle)})
    })
  }


  // Serialize parent Element instance
  if (this.parent) newObj.parent = this.parent.id

  // Recursively serialize child elements
  if (this.childElements.size > 0) {
    newObj.childElements = {};
    for (const [id, child] of this.childElements.entries()) {
      newObj.childElements[id] = JSON.parse(child._serialize());
    }
  }

  newObj.pageFns = newObj._DOMPage._serializeFns()

  // Remove non-serializable properties
  delete newObj.node;
  delete newObj.doc;
  delete newObj.page;

  // stringify the Element object preserving the attributes and tag name for reconstruction
  return JSON.stringify(newObj);
}

_reconstructEvents() {
  if (!this.events) return undefined
  this.events = this.events.map(item => {
    item.handle = new Function(...item.handle.args, item.handle.body)
    return item
  })
  this.events.forEach(e => {
    this.node.addEventListener(e.event, e.handle)
  })
  this._disabled = false
}
  
}

function functionToString(fn) {
  const fnStr = fn.toString().trim();

  // For regular functions: function name(args) { body }
  let match = fnStr.match(/^function\s*[^(]*\(([^)]*)\)\s*{([\s\S]*)}$/);
  if (match) {
    return {
      args: match[1].split(',').map(a => a.trim()).filter(Boolean),
      body: match[2].replace(/}$/, '').trim()
    };
  }

  // For arrow functions: (args) => { body } or args => expr
  match = fnStr.match(/^(?:\(([^)]*)\)|([^=()]+))\s*=>\s*{?([\s\S]*)}?$/);
  if (match) {
    const args = (match[1] || match[2] || '').split(',').map(a => a.trim()).filter(Boolean);
    let body = match[3].trim();
    // Remove trailing } for block bodies
    if (body.endsWith('}')) body = body.slice(0, -1).trim();
    return { args, body };
  }

  throw new Error('Unsupported function format');
}

export default DOMRender