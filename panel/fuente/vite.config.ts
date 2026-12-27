import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// El resultado va a halcon_privado/app: queda fuera de public_html y solo lo
// entrega panel.php a quien haya iniciado sesión.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: { outDir: '../servidor/halcon_privado/app', emptyOutDir: true },
});
