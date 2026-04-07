const http = require('http'); // import HTTP module

// Create a server
const server = http.createServer((req, res) => {
    // Set header
    res.writeHead(200, {'Content-Type': 'text/plain'});

    // Send response data
    if (req.url === '/hello') {
        res.write('Hello! This is data sent over HTTP.');
    } else if (req.url === '/data') {
        // Sending JSON data
        const data = { name: "Siri", course: "MERN" };
        res.write(JSON.stringify(data));
    } else {
        res.write('Welcome! Use /hello or /data');
    }
    
    res.end(); // End the response
});

// Server listens on port 3000
server.listen(5000, () => {
    console.log('Server is running at http://localhost:5000');
});