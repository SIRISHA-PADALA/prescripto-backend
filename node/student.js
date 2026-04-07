const http = require('http');
const ejs = require('ejs');

const server = http.createServer((req, res) => {
    if (req.url === '/') {
        const data = { name: "Sirisha", course: "MERN", age: 19 };
        ejs.renderFile('./views/student.ejs', data, (err, html) => {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(html);
        });
    }
});

server.listen(5000, () => {
    console.log('Server running at http://localhost:5000');
});










