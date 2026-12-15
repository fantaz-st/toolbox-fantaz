const MAX_WORKERS = 4
const queue = []
const workers = []
const idleWorkers = []
const activeJobs = new Map()
let nextId = 0

function removeWorker(worker) {
  const workerIndex = workers.indexOf(worker)
  if (workerIndex !== -1) workers.splice(workerIndex, 1)

  const idleIndex = idleWorkers.indexOf(worker)
  if (idleIndex !== -1) idleWorkers.splice(idleIndex, 1)

  worker.terminate()
}

function failWorker(worker, message) {
  const job = activeJobs.get(worker)
  activeJobs.delete(worker)
  removeWorker(worker)
  if (job) job.reject(new Error(message || 'Image processing worker failed.'))
  pump()
}

function createWorker() {
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
  workers.push(worker)
  worker.onmessage = (event) => {
    const job = activeJobs.get(worker)
    if (!job || event.data.id !== job.id) return

    activeJobs.delete(worker)
    if (event.data.ok) job.resolve(event.data)
    else job.reject(new Error(event.data.error || 'Image processing failed.'))

    idleWorkers.push(worker)
    pump()
  }
  worker.onerror = (event) => {
    event.preventDefault()
    failWorker(worker, event.message)
  }
  worker.onmessageerror = () => failWorker(worker, 'Could not read the image processing result.')
  return worker
}

function pump() {
  while (queue.length) {
    let worker = idleWorkers.pop()
    if (!worker && workers.length < MAX_WORKERS) {
      try {
        worker = createWorker()
      } catch (error) {
        const job = queue.shift()
        job.reject(error instanceof Error ? error : new Error(String(error)))
        continue
      }
    }
    if (!worker) return

    const job = queue.shift()
    activeJobs.set(worker, job)
    try {
      worker.postMessage({ id: job.id, file: job.file, settings: job.settings, logo: job.logo })
    } catch (error) {
      activeJobs.delete(worker)
      idleWorkers.push(worker)
      job.reject(error instanceof Error ? error : new Error(String(error)))
    }
  }
}

export function processFile(file, settings, logo) {
  return new Promise((resolve, reject) => {
    queue.push({ id: nextId++, file, settings, logo, resolve, reject })
    pump()
  })
}
