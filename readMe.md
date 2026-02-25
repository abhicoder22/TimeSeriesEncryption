# Encrypted Time-Series Data Stream Application

This project implements a backend that receives encrypted messages from an emitter over TCP, decrypts and validates them,
 stores them in MongoDB as time-series data, and broadcasts real-time updates to a React frontend using WebSocket.

# To run project
# backend
1. install required dependencies
    npm install mongoose express ws
2. run command npm start
3. node emitter.js

# Frontend
1. npm start


