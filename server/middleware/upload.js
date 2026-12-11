import fs from 'fs'
import path from 'path'
import multer from 'multer'
import { isCloudinaryConfigured } from '../config/cloudinary.js'

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

const allowedMime = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp']

function makeUploader(subdir) {
  const storage = isCloudinaryConfigured()
    ? multer.memoryStorage()
    : (() => {
        const targetDir = path.resolve('uploads', subdir)
        ensureDir(targetDir)
        return multer.diskStorage({
          destination: (_req, _file, cb) => cb(null, targetDir),
          filename: (_req, file, cb) => {
            const ext = path.extname(file.originalname).toLowerCase() || '.png'
            cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`)
          },
        })
      })()

  return multer({
    storage,
    limits: { fileSize: Number(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!allowedMime.includes(file.mimetype)) {
        return cb(new Error('Only JPG, PNG, and WEBP images are allowed'))
      }
      cb(null, true)
    },
  })
}

export const uploadProof = makeUploader('proofs')
export const uploadQr = makeUploader('qrcodes')
