const http = require('http');
const { type } = require('os');
const { stringify } = require('querystring');

const server = http.createServer((req,res)=>{
    res.whiteHead(200,{'content-type': text/plain})

    if(req.url==='/hello')
    {
        res.write('hello');
    }
    else if(req.url==='/data')
    {
        const data = {name:"siri",course:"mern"};
        res.write(JSON.stringify(data));
    }
    else{
        res.write('welcome')
    }
    res.end();
});
server.listen(5000,()=>{
    console.log('server is running at http://localhost:5000');
});
