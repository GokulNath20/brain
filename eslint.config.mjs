import next from 'eslint-config-next/core-web-vitals';
import ts from 'eslint-config-next/typescript';

const config = [
  { ignores: ['.next/**', 'src/generated/**', 'next-env.d.ts'] },
  ...next,
  ...ts,
  {
    // The render loop writes to GPU buffers and uniforms every frame, on purpose, outside React state.
    files: ['src/scene/**'],
    rules: { 'react-hooks/immutability': 'off', 'react-hooks/refs': 'off' },
  },
];

export default config;
