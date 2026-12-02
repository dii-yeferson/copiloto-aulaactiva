/** @type {import('next').NextConfig} */
// Patrón oficial Next.js + FastAPI de Vercel: en desarrollo /api/py va a uvicorn; en producción, a la función de Python
const nextConfig = {
  rewrites: async () => [
    {
      source: '/api/py/:path*',
      destination: process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:8000/api/py/:path*' : '/api/',
    },
    {
      source: '/docs',
      destination: process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:8000/api/py/docs' : '/api/py/docs',
    },
  ],
};
module.exports = nextConfig;
