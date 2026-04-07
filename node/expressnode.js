var express = require("express");
var app = express();

app.use(express.json());

app.get("/", function(req, res){
    res.send("Home Page");
});

app.post("/admin", function(req, res){
    const name = req.body.name;
    const age = req.body.age;
    res.send("Data received: " + name + " " + age);
});

app.put("/admin/:id", function(req, res){
    const id = req.params.id;
    res.send("Data updated " + id);
});

app.delete("/admin/:id", function(req, res){
    const id = req.params.id;
    res.send("Data deleted " + id);
});

app.listen(3000);
console.log("server is running");