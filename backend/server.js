//API FRAMEWORK
const express = require('express');
//CROSS ORIGIN RESOURCE SHARING
const cors = require('cors');
//ENVIRONMENT VARIABLES
require ('dotenv').config();

const logger = require('./src/modules/authentication/middleware/logger.js');
const { notFound, errorHandler } = require('./src/modules/authentication/middleware/errorHandler.js');

//ROUTES
const routes = require('./routes/index.js')

//UTILIZATION IOF EXPRESS
const allowedOrigins = [
  'http://localhost:8080',
];

const corsOptions = {
  origin: function (origin, callback) {
    
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  }
};


const app = express();
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(logger);

//USE ROUTES
app.use('/api', routes)

app.use(notFound);
app.use(errorHandler);


app.listen(process.env.PORT, () => {
    console.log(`Server is runnimg on Port ${process.env.PORT}`)

})


