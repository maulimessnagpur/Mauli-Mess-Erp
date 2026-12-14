import { v2 as cloudinary } from 'cloudinary'

function isRealEnvValue(val) {
  const s = String(val || '').trim()
  return Boolean(s && !s.startsWith('your_') && !s.includes('placeholder'))
}

export function isCloudinaryConfigured() {
  return (
    isRealEnvValue(process.env.CLOUDINARY_CLOUD_NAME) &&
    isRealEnvValue(process.env.CLOUDINARY_API_KEY) &&
    isRealEnvValue(process.env.CLOUDINARY_API_SECRET)
  )
}

function ensureConfigured() {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env.'
    )
  }
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  })
}

export function uploadBufferToCloudinary(buffer, { folder = 'mauli-mess', publicId } = {}) {
  ensureConfigured()
  return new Promise((resolve, reject) => {
    const options = {
      folder,
      resource_type: 'image',
      overwrite: true,
    }
    if (publicId) options.public_id = publicId

    const stream = cloudinary.uploader.upload_stream(options, (err, result) => {
      if (err) return reject(err)
      resolve({
        url: result.secure_url,
        publicId: result.public_id,
      })
    })
    stream.end(buffer)
  })
}

export default cloudinary
