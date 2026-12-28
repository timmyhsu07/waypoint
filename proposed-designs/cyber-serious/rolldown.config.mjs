export default {
  input: 'main.ts',
  output: { file: '/tmp/waypoint-serious.js', format: 'iife', minify: true },
  resolve: { modules: ['../../frontend/node_modules'] },
  moduleTypes: { '.css': 'empty' },
  transform: { define: { 'process.env.NODE_ENV': '"production"' } },
}
