import { DOMRender } from "../domrender/index.js";
import "../anime/anime.umd.min.js";

const domrender = await new DOMRender()
await domrender.request('mainSection')

const { home } = document

home.get('startBtn').node.click()