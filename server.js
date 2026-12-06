
require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const Student = require('./models/Student');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json({ limit: '100kb' }));

// Serve frontend files
app.use(express.static(path.join(__dirname, 'public')));

// Error response function
const fail = (res, status, message) =>
    res.status(status).json({
        success: false,
        message
    });

// Frontend home page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// API information
app.get('/api', (req, res) => {
    res.json({
        application: 'Student Management REST API',
        status: 'Running',
        endpoints: {
            health: 'GET /api/health',
            create: 'POST /api/students',
            readAll: 'GET /api/students',
            readOne: 'GET /api/students/:id',
            update: 'PUT /api/students/:id',
            delete: 'DELETE /api/students/:id'
        }
    });
});

// Database health check
app.get('/api/health', (req, res) => {
    const connected = mongoose.connection.readyState === 1;

    res.status(connected ? 200 : 503).json({
        server: 'Online',
        database: connected ? 'Connected' : 'Disconnected'
    });
});

// Data validation middleware
function validateData(req, res, next) {
    const fields = [
        'name',
        'prn',
        'email',
        'course',
        'year',
        'division',
        'cgpa'
    ];

    if (
        !req.body ||
        typeof req.body !== 'object' ||
        Array.isArray(req.body)
    ) {
        return fail(res, 400, 'Valid JSON data is required');
    }

    for (const field of Object.keys(req.body)) {
        if (!fields.includes(field)) {
            return fail(res, 400, `Invalid field: ${field}`);
        }
    }

    for (const field of fields) {
        const type = ['year', 'cgpa'].includes(field)
            ? 'number'
            : 'string';

        if (
            typeof req.body[field] !== type ||
            (type === 'number' &&
                !Number.isFinite(req.body[field]))
        ) {
            return fail(res, 400, `${field} must be a ${type}`);
        }
    }

    next();
}

// Validate MongoDB Object ID
app.param('id', (req, res, next, id) => {
    if (!mongoose.isObjectIdOrHexString(id)) {
        return fail(res, 400, 'Invalid student ID');
    }

    next();
});

// CREATE: Add student
app.post('/api/students', validateData, async (req, res) => {
    const student = await Student.create(req.body);

    res.location(`/api/students/${student._id}`)
        .status(201)
        .json({
            success: true,
            message: 'Student created successfully',
            data: student
        });
});

// READ: Get all students
app.get('/api/students', async (req, res) => {
    const students = await Student.find();

    res.json({
        success: true,
        count: students.length,
        data: students
    });
});

// READ: Get student by ID
app.get('/api/students/:id', async (req, res) => {
    const student = await Student.findById(req.params.id);

    if (!student) {
        return fail(res, 404, 'Student not found');
    }

    res.json({
        success: true,
        data: student
    });
});

// UPDATE: Update student
app.put('/api/students/:id', validateData, async (req, res) => {
    const student = await Student.findByIdAndUpdate(
        req.params.id,
        { $set: req.body },
        {
            new: true,
            runValidators: true
        }
    );

    if (!student) {
        return fail(res, 404, 'Student not found');
    }

    res.json({
        success: true,
        message: 'Student updated successfully',
        data: student
    });
});

// DELETE: Delete student
app.delete('/api/students/:id', async (req, res) => {
    const student = await Student.findByIdAndDelete(
        req.params.id
    );

    if (!student) {
        return fail(res, 404, 'Student not found');
    }

    res.json({
        success: true,
        message: 'Student deleted successfully',
        data: student
    });
});

// Handle unknown endpoints
app.use((req, res) => {
    return fail(res, 404, 'API endpoint not found');
});

// Centralized error handling
app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    // Invalid JSON
    if (error.type === 'entity.parse.failed') {
        return fail(res, 400, 'Invalid JSON format');
    }

    // Request size validation
    if (error.type === 'entity.too.large') {
        return fail(res, 413, 'Request body too large');
    }

    // Mongoose validation errors
    if (error.name === 'ValidationError') {
        const errors = Object.values(error.errors)
            .map(err => err.message);

        return res.status(400).json({
            success: false,
            message: errors.join(', '),
            errors: errors
        });
    }

    // Duplicate PRN or email
    if (error.code === 11000) {
        return fail(res, 409, 'PRN or email already exists');
    }

    // Invalid data type or ID
    if (error.name === 'CastError') {
        return fail(res, 400, 'Invalid data type or ID');
    }

    // Database connection errors
    if (
        mongoose.connection.readyState !== 1 ||
        [
            'MongoNetworkError',
            'MongoServerSelectionError',
            'MongooseServerSelectionError'
        ].includes(error.name)
    ) {
        return fail(res, 503, 'Database unavailable');
    }

    console.error(error.message);

    return fail(res, 500, 'Internal server error');
});

// Connect MongoDB and start server
async function startServer() {
    try {
        await mongoose.connect(process.env.MONGODB_URI, {
            serverSelectionTimeoutMS: 10000
        });

        await Student.init();

        console.log('MongoDB Connected Successfully');

        app.listen(PORT, '0.0.0.0', () => {
            console.log(`Server running on port ${PORT}`);
            console.log(`Frontend: http://localhost:${PORT}`);
            console.log(`REST API: http://localhost:${PORT}/api`);
        });

    } catch (error) {
        console.error('Connection failed:', error.message);
        process.exit(1);
    }
}

startServer();
