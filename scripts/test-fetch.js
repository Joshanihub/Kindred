const http = require('http');

const options = {
  hostname: '127.0.0.1',
  port: 3000,
  path: '/es/campaigns',
  method: 'GET',
  headers: {
    'Accept-Language': 'es'
  }
};

const req = http.request(options, (res) => {
  console.log(`STATUS: ${res.statusCode}`);
  console.log(`HEADERS: ${JSON.stringify(res.headers)}`);
  res.setEncoding('utf8');
  let body = '';
  res.on('data', (chunk) => {
    body += chunk;
  });
  res.on('end', () => {
    console.log(`Body snippet: ${body.substring(0, 500)}`);
    console.log(`Includes 'Campañas': ${body.includes('Campañas')}`);
  });
});

req.on('error', (e) => {
  console.error(`problem with request: ${e.message}`);
});

req.end();
