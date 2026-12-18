import app from './app.js';

const port = Number(process.env.API_PORT || 4000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('API_PORT must be a number between 1 and 65535.');
  process.exit(1);
}

app.listen(port, () => {
  console.log('CommerceIQ API: http://localhost:' + port + '/api/v1/health');
});
