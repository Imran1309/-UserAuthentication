require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const User = require('./models/User');
const Task = require('./models/Task');

const app = express();
const PORT = process.env.PORT || 3005;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/taskflow';
const JWT_SECRET = process.env.JWT_SECRET || 'taskflow_premium_jwt_secret_key_2026_xyz!@#';

// Connect to MongoDB
mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ Connected to MongoDB database'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Authentication Middleware
function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    console.error('JWT verification error:', error.message);
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

// RESTful Authentication Routes

// 1. POST /api/auth/register - Register a new user
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password, name, role } = req.body;
    
    if (!username || !password || !name) {
      return res.status(400).json({ error: 'Username, password and name are required' });
    }

    const existingUser = await User.findOne({ username: username.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ error: 'Username is already taken' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({
      username: username.toLowerCase(),
      password: hashedPassword,
      name,
      role: role || 'Project Manager'
    });

    await newUser.save();

    // Generate JWT token
    const token = jwt.sign(
      { id: newUser._id, username: newUser.username, name: newUser.name, role: newUser.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      token,
      user: {
        id: newUser._id,
        username: newUser.username,
        name: newUser.name,
        role: newUser.role
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 2. POST /api/auth/login - Authenticate credentials and return JWT
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const user = await User.findOne({ username: username.toLowerCase() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: user._id, username: user.username, name: user.name, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        name: user.name,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 3. GET /api/auth/me - Retrieve current logged-in user profile
app.get('/api/auth/me', authenticateJWT, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 4. PUT /api/auth/profile - Update current logged-in user profile
app.put('/api/auth/profile', authenticateJWT, async (req, res) => {
  try {
    const { name, role } = req.body;
    if (!name || !role) {
      return res.status(400).json({ error: 'Name and role are required' });
    }
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    user.name = name.trim();
    user.role = role.trim();
    await user.save();
    
    res.json({
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        username: user.username,
        name: user.name,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});


// Secured RESTful Task Routes (Scoped by User Ownership)

// 1. GET /api/tasks - Retrieve tasks for the authenticated user
app.get('/api/tasks', authenticateJWT, async (req, res) => {
  try {
    const { status, priority, search } = req.query;
    let filter = { user: req.user.id };

    if (status) {
      filter.status = status;
    }
    if (priority) {
      filter.priority = priority;
    }
    if (search) {
      const queryReg = new RegExp(search, 'i');
      filter.$or = [
        { title: queryReg },
        { description: queryReg }
      ];
    }

    const tasks = await Task.find(filter).sort({ createdAt: -1 });
    res.json(tasks);
  } catch (error) {
    console.error('Error fetching tasks:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 2. GET /api/tasks/:id - Retrieve a single task by ID
app.get('/api/tasks/:id', authenticateJWT, async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user: req.user.id });
    if (!task) {
      return res.status(404).json({ error: 'Task not found or unauthorized' });
    }
    res.json(task);
  } catch (error) {
    console.error('Error fetching task by ID:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 3. POST /api/tasks - Create a new task
app.post('/api/tasks', authenticateJWT, async (req, res) => {
  try {
    const { title, description, status, priority, dueDate } = req.body;

    if (!title || typeof title !== 'string' || title.trim() === '') {
      return res.status(400).json({ error: 'Title is required and must be a valid string' });
    }

    const newTask = new Task({
      title: title.trim(),
      description: description ? description.trim() : '',
      status: status || 'todo',
      priority: priority || 'medium',
      dueDate: dueDate || '',
      user: req.user.id
    });

    await newTask.save();
    res.status(201).json(newTask);
  } catch (error) {
    console.error('Error creating task:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 4. PUT /api/tasks/:id - Update an existing task
app.put('/api/tasks/:id', authenticateJWT, async (req, res) => {
  try {
    const { title, description, status, priority, dueDate } = req.body;

    if (title !== undefined && (typeof title !== 'string' || title.trim() === '')) {
      return res.status(400).json({ error: 'Title must be a valid non-empty string' });
    }

    const task = await Task.findOne({ _id: req.params.id, user: req.user.id });
    if (!task) {
      return res.status(404).json({ error: 'Task not found or unauthorized' });
    }

    // Merge changes
    if (title !== undefined) task.title = title.trim();
    if (description !== undefined) task.description = description.trim();
    if (status !== undefined) task.status = status;
    if (priority !== undefined) task.priority = priority;
    if (dueDate !== undefined) task.dueDate = dueDate;

    await task.save();
    res.json(task);
  } catch (error) {
    console.error('Error updating task:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 5. DELETE /api/tasks/:id - Delete a task
app.delete('/api/tasks/:id', authenticateJWT, async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    if (!task) {
      return res.status(404).json({ error: 'Task not found or unauthorized' });
    }
    res.json({ message: 'Task deleted successfully', task });
  } catch (error) {
    console.error('Error deleting task:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 6. POST /api/tasks/reset - Reset user's task database to initial mock data
app.post('/api/tasks/reset', authenticateJWT, async (req, res) => {
  try {
    // Clear only this user's tasks
    await Task.deleteMany({ user: req.user.id });

    const initialTasks = [
      {
        title: "Set up project repository",
        description: "Initialize the Git repository, configure .gitignore, and set up the package.json and project workspace files.",
        status: "done",
        priority: "high",
        dueDate: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
        user: req.user.id
      },
      {
        title: "Design RESTful API",
        description: "Design endpoints for handling CRUD operations on tasks. Setup Express routes, body-parser, and CORS middleware.",
        status: "in_progress",
        priority: "medium",
        dueDate: new Date(Date.now() + 86400000 * 4).toISOString().split('T')[0],
        user: req.user.id
      },
      {
        title: "Create Glassmorphic UI layout",
        description: "Implement a gorgeous dark/light mode dashboard interface with a custom font, grid layouts, and interactive task cards.",
        status: "todo",
        priority: "high",
        dueDate: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
        user: req.user.id
      },
      {
        title: "Conduct user testing",
        description: "Gather feedback from stakeholders on the task dashboard transitions, accessibility, and micro-interactions.",
        status: "todo",
        priority: "low",
        dueDate: new Date(Date.now() + 86400000 * 12).toISOString().split('T')[0],
        user: req.user.id
      }
    ];

    const createdTasks = await Task.insertMany(initialTasks);
    res.json({ message: 'Database reset successful', tasks: createdTasks });
  } catch (error) {
    console.error('Error resetting database:', error);
    res.status(500).json({ error: 'Failed to reset database' });
  }
});

// 7. POST /api/tasks/clear - Clear all tasks for user from database
app.post('/api/tasks/clear', authenticateJWT, async (req, res) => {
  try {
    await Task.deleteMany({ user: req.user.id });
    res.json({ message: 'Database cleared successfully', tasks: [] });
  } catch (error) {
    console.error('Error clearing database:', error);
    res.status(500).json({ error: 'Failed to clear database' });
  }
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal Server Error' });
});

// Start the server
app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`🚀 TaskFlow backend running at http://localhost:${PORT}`);
  console.log(`📂 Serving static frontend from: ${path.join(__dirname, 'public')}`);
  console.log(`==================================================`);
});

module.exports = app;
