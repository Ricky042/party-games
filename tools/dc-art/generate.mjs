/* global process, console, fetch, setTimeout, URL */
// Generates the DC card art on a local ComfyUI (http://127.0.0.1:8188) with SDXL, from prompts.json (the base set)
// prompts-jld.json (Justice League Dark, its own darker style line), prompts-bn.json, prompts-wl.json and prompts-sr.json (Saltroad). Images land in ComfyUI's output folder as
// dc/<id>_0000N_.png; make-webp.py turns the picked ones into public/dc-art/.
//
//   node tools/dc-art/generate.mjs                    every card of both sets, 2 variants each
//   node tools/dc-art/generate.mjs --set jld          one set's cards (base, jld, bn, wl or sr: Saltroad)
//   node tools/dc-art/generate.mjs punch kick         only these (ids as in the prompts, heroes without "hero:")
//   node tools/dc-art/generate.mjs --variants 4 riddler
//   node tools/dc-art/generate.mjs --set sr --variants 2 --one --skip-done
//        --one: each variant its own 1-image job (two 1024 images at once can stall the 3080's 10 GB on the decode);
//        --skip-done: leave out cards that already have their variants in ComfyUI's output folder (COMFY_OUT)
// A sheet's "negatives" adds to its negative prompt for one card (keeping a grappling gun from drawing a pistol).
import { readFileSync, readdirSync, existsSync } from 'node:fs'

const HOST = process.env.COMFY ?? 'http://127.0.0.1:8188'
const CHECKPOINT = process.env.CKPT ?? 'sd_xl_base_1.0.safetensors'
const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'))
const sheets = { base: read('./prompts.json'), jld: read('./prompts-jld.json'), bn: read('./prompts-bn.json'), wl: read('./prompts-wl.json'), wlb: read('./prompts-wlb.json'), sr: read('./prompts-sr.json'), wleu: read('./prompts-wleu.json'), wlbd: read('./prompts-wlbd.json') }

const args = process.argv.slice(2)
let variants = 2
let set = null
let one = false
let tiled = false
let skipDone = false
let lora = null // --lora file.safetensors:0.8 — a style add-on from ComfyUI's models/loras
let tag = '' // --tag x — save as dc/x/<id>, so runs with different add-ons sit apart
let trigger = '' // --trigger 'words' — put before every prompt (an add-on's trigger words)
const only = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--variants') variants = Number(args[++i])
  else if (args[i] === '--set') set = args[++i]
  else if (args[i] === '--one') { one = true; tiled = true }
  else if (args[i] === '--tiled') tiled = true
  else if (args[i] === '--skip-done') skipDone = true
  else if (args[i] === '--lora') lora = args[++i]
  else if (args[i] === '--tag') tag = args[++i]
  else if (args[i] === '--trigger') trigger = args[++i]
  else only.push(args[i])
}
const jobs = Object.entries(sheets)
  .filter(([name]) => !set || name === set)
  .flatMap(([, sheet]) => Object.entries(sheet.cards).map(([key, scene]) => ({ id: key.replace(/^hero:/, ''), scene, sheet })))
  .filter(j => !only.length || only.includes(j.id))
const OUT = process.env.COMFY_OUT ?? 'A:/ComfyUI/ComfyUI/output/dc'
const made = id => (existsSync(OUT) ? readdirSync(OUT).filter(f => f.startsWith(id + '_') && /_\d{5}_\.png$/.test(f)).length : 0)
if (skipDone) jobs.splice(0, jobs.length, ...jobs.filter(j => made(j.id) < variants))

function workflow(id, scene, seed, sheet, batch = variants) {
  const [loraName, loraStrength = '0.8'] = lora ? lora.split(':') : []
  const m = lora ? ['10', 0] : ['4', 0]
  const c = lora ? ['10', 1] : ['4', 1]
  return {
    ...(lora ? { 10: { class_type: 'LoraLoader', inputs: { model: ['4', 0], clip: ['4', 1], lora_name: loraName, strength_model: Number(loraStrength), strength_clip: Number(loraStrength) } } } : {}),
    4: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: CHECKPOINT } },
    5: { class_type: 'EmptyLatentImage', inputs: { width: sheet.size?.[0] ?? 1024, height: sheet.size?.[1] ?? 1024, batch_size: batch } },
    6: { class_type: 'CLIPTextEncode', inputs: { text: `${trigger ? trigger + ', ' : ''}${scene}, ${sheet.style}`, clip: c } },
    7: { class_type: 'CLIPTextEncode', inputs: { text: [sheet.negative, sheet.negatives?.[id]].filter(Boolean).join(', '), clip: c } },
    3: {
      class_type: 'KSampler',
      inputs: { seed, steps: 30, cfg: 7, sampler_name: 'dpmpp_2m', scheduler: 'karras', denoise: 1, model: m, positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] },
    },
    // tiled: a whole 1024 decode can stall a 10 GB card with the model loaded (--tiled, on by default with --one)
    8: tiled
      ? { class_type: 'VAEDecodeTiled', inputs: { samples: ['3', 0], vae: ['4', 2], tile_size: 512, overlap: 64, temporal_size: 64, temporal_overlap: 8 } }
      : { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 2] } },
    9: { class_type: 'SaveImage', inputs: { filename_prefix: tag ? `dc/${tag}/${id}` : `dc/${id}`, images: ['8', 0] } },
  }
}

const queued = []
for (const j of jobs) {
  for (let v = 0; v < (one ? variants - (skipDone ? made(j.id) : 0) : 1); v++) {
    const seed = Math.floor(Math.random() * 2 ** 32)
    const res = await fetch(`${HOST}/prompt`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: workflow(j.id, j.scene, seed, j.sheet, one ? 1 : variants) }) })
    if (!res.ok) throw new Error(`ComfyUI refused ${j.id}: ${res.status} ${await res.text()}`)
    queued.push({ id: j.id, promptId: (await res.json()).prompt_id })
  }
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
