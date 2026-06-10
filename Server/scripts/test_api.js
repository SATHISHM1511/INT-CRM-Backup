import http from 'http';

const options = {
    hostname: 'localhost',
    port: 5001,
    path: '/api/help',
    method: 'GET',
    headers: {
        'Authorization': 'Bearer test_token_simulated'
    }
};

const req = http.request(options, (res) => {
    console.log(`STATUS: ${res.statusCode}`);
    res.setEncoding('utf8');
    res.on('data', (chunk) => {
        console.log(`BODY: ${chunk}`);
    });
    res.on('end', () => {
        console.log('No more data in response.');
    });
});

req.on('error', (e) => {
    console.error(`problem with request: ${e.message}`);
});

req.end();
