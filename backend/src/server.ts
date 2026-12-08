import express from 'express'

const app = express()
app.use(express.json())

app.listen(3000,()=>{
    console.log("executando na porta 3000")
})