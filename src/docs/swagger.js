const swaggerJsdoc = require('swagger-jsdoc');
const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'API Cobranca-Service',
            version: '1.0.0',
            description: 'Documentação da API Cobranca-Service'
        },
        servers: [
            {
                url: 'http://localhost:7544',
                description: 'Servidor local'
            }
        ]
    },
    apis: ['./src/routes/*.js']
};
const swaggerSpec = swaggerJsdoc(options);
module.exports = swaggerSpec;