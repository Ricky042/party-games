/* global process, console, fetch, setTimeout, URL */
// Generates the DC card art on a local ComfyUI (http://127.0.0.1:8188) with SDXL, from prompts.json (the base set)
// and prompts-jld.json (Justice League Dark, its own darker style line). Images land in ComfyUI's output folder as
// dc/<id>_0000N_.png; make-webp.py turns the picked ones into public/dc-art/.
//
//   node tools/dc-art/generate.mjs                    every card of both sets, 2 variants each
//   node tools/dc-art/generate.mjs --set jld          one set's cards (base or jld)
//   node tools/dc-art/generate.mjs punch kick         only these (ids as in the prompts, heroes without "hero:")
//   node tools/dc-art/generate.mjs --variants 4 riddler
import { readFileSync } from 'node:fs'

const HOST = process.env.COMFY ?? 'http://127.0.0.1:8188'
const CHECKPOINT = process.env.CKPT ?? 'sd_xl_base_1.0.safetensors'
const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'))
const sheets = { base: read('./prompts.json'), jld: read('./prompts-jld.json') }

const args = process.argv.slice(2)
let variants = 2
let set = null
const only = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--variants') variants = Number(args[++i])
  else if (args[i] === '--set') set = args[++i]
  else only.push(args[i])
}
const jobs = Object.entries(sheets)
  .filter(([name]) => !set || name === set)
  .flatMap(([, sheet]) => Object.entries(sheet.cards).map(([key, scene]) => ({ id: key.replace(/^hero:/, ''), scene, sheet })))
  .filter(j => !only.length || only.includes(j.id))

function workflow(id, scene, seed, sheet) {
  return {
    4: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: CHECKPOINT } },
    5: { class_type: 'EmptyLatentImage', inputs: { width: 1024, height: 1024, batch_size: variants } },
    6: { class_type: 'CLIPTextEncode', inputs: { text: `${scene}, ${sheet.style}`, clip: ['4', 1] } },
    7: { class_type: 'CLIPTextEncode', inputs: { text: sheet.negative, clip: ['4', 1] } },
    3: {
      class_type: 'KSampler',
      inputs: { seed, steps: 30, cfg: 7, sampler_name: 'dpmpp_2m', scheduler: 'karras', denoise: 1, model: ['4', 0], positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] },
    },
    8: { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 2] } },
    9: { class_type: 'SaveImage', inputs: { filename_prefix: `dc/${id}`, images: ['8', 0] } },
  }
}

const queued = []
for (const j of jobs) {
  const seed = Math.floor(Math.random() * 2 ** 32)
  const res = await fetch(`${HOST}/prompt`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: workflow(j.id, j.scene, seed, j.sheet) }) })
  if (!res.ok) throw new Error(`ComfyUI refused ${j.id}: ${res.status} ${await res.text()}`)
  queued.push({ id: j.id, promptId: (await res.json()).prompt_id })
}
console.log(`Queued ${queued.length} cards × ${variants}.`)

let done = 0
const started = Date.now()
for (const q of queued) {
  for (;;) {
    const h = await (await fetch(`${HOST}/history/${q.promptId}`)).json()
    const entry = h[q.promptId]
    if (entry?.status?.completed || entry?.outputs?.['9']) break
    if (entry?.status?.status_str === 'error') throw new Error(`${q.id} failed: ${JSON.stringify(entry.status.messages)}`)
    await new Promise(r => setTimeout(r, 1500))
  }
  done += 1
  console.log(`${done}/${queued.length} ${q.id} (${Math.round((Date.now() - started) / 1000)} s)`)
}
