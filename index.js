const express = require('express')
const app = express()
const { MongoClient, ServerApiVersion } = require('mongodb');
const cors=require('cors')
require('dotenv').config()
const port =process.env.PORT || 3000
app.use(cors())
app.use(express.json())



const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.pd9mpbl.mongodb.net/?appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    const userCollection=client.db('eduguideai').collection('users')
    const assignmentCollection=client.db('eduguideai').collection('assignments')
    const submissionCollection=client.db('eduguideai').collection('submissions')
    const courseCollection=client.db('eduguideai').collection('courses')
    const enrollmentCollection=client.db('eduguideai').collection('enrollments')
    app.post('/users', async(req,res)=>{
 try {
    const { uid, name, email, photoURL, userType, createdAt, provider } = req.body;
 
    // Check if user already exists
    const existingUser = await userCollection.findOne({ uid });
    
    if (existingUser) {
      return res.status(200).json({ 
        message: 'User already exists', 
        user: existingUser 
      });
    }

    // Create new user
   const userProfile= req.body;

    const result=await userCollection.insertOne(userProfile);

  res.send(result)
} catch (error) {
  console.error('Error creating user:', error);
  res.status(500).json({
    message: 'Failed to create user',
    error: error.message
  });
  }
})


app.get('/user/role/:email', async (req, res) => {
      const email = req.params.email
      const result = await userCollection.findOne({ email })
      console.log(result)
      if (!result) return res.status(404).send({ message: 'User Not Found.' })
      res.send({ role: result?.userType })
    })


app.get('/users/:identifier', async (req, res) => {
  const identifier = req.params.identifier; 
  
  // Try to find by email first, then by uid
  let user = await userCollection.findOne({ email: identifier });
  
  if (!user) {
    user = await userCollection.findOne({ uid: identifier });
  }

  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  res.send(user);
});

// GET - Get users by role (for admin)
app.get('/users/role/:userType', async (req, res) => {
  try {
    const { userType } = req.params;
    const users = await userCollection.find({ userType }).sort({ createdAt: -1 }).toArray();
    res.send(users);
  } catch (error) {
    console.error('Error fetching users by role:', error);
    res.status(500).json({ 
      message: 'Failed to fetch users', 
      error: error.message 
    });
  }
});

// DELETE - Delete user by uid
app.delete('/users/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    const result = await userCollection.deleteOne({ uid });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.send({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ 
      message: 'Failed to delete user', 
      error: error.message 
    });
  }
});

// create assignment model
app.post('/assignments', async (req, res) => {
 
    const newAssignment = req.body;
    const result = await assignmentCollection.insertOne(newAssignment);
res.send(result);
    
});

// GET - Get all assignments
app.get('/assignments', async (req, res) => {
  try {
    const assignments = await assignmentCollection.find().sort({ createdAt: -1 }).toArray();
    res.send(assignments);
  } catch (error) {
    console.error('Error fetching assignments:', error);
    res.status(500).json({ 
      message: 'Failed to fetch assignments', 
      error: error.message 
    });
  }
});

// POST - Create new submission
app.post('/submissions', async (req, res) => {
  try {
    const newSubmission = req.body;
    const result = await submissionCollection.insertOne(newSubmission);
    res.send({ ...newSubmission, _id: result.insertedId });
  } catch (error) {
    console.error('Error creating submission:', error);
    res.status(500).json({ 
      message: 'Failed to create submission', 
      error: error.message 
    });
  }
});

// GET - Get all submissions (for teachers)
app.get('/submissions', async (req, res) => {
  try {
    const submissions = await submissionCollection.find().sort({ submittedAt: -1 }).toArray();
    res.send(submissions);
  } catch (error) {
    console.error('Error fetching submissions:', error);
    res.status(500).json({ 
      message: 'Failed to fetch submissions', 
      error: error.message 
    });
  }
});

// GET - Get submissions by student ID
app.get('/submissions/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const submissions = await submissionCollection.find({ studentId }).sort({ submittedAt: -1 }).toArray();
    res.send(submissions);
  } catch (error) {
    console.error('Error fetching student submissions:', error);
    res.status(500).json({ 
      message: 'Failed to fetch submissions', 
      error: error.message 
    });
  }
});

// PATCH - Grade a submission
app.patch('/submissions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { marks, feedback, status, gradedAt } = req.body;
    
    const { ObjectId } = require('mongodb');
    const result = await submissionCollection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { 
        $set: { 
          marks, 
          feedback, 
          status, 
          gradedAt 
        } 
      },
      { returnDocument: 'after' }
    );

    res.send(result);
  } catch (error) {
    console.error('Error grading submission:', error);
    res.status(500).json({ 
      message: 'Failed to grade submission', 
      error: error.message 
    });
  }
});

// ========== COURSE ROUTES ==========

// POST - Create new course
app.post('/courses', async (req, res) => {
  try {
    const newCourse = req.body;
    const result = await courseCollection.insertOne(newCourse);
    res.send({ ...newCourse, _id: result.insertedId });
  } catch (error) {
    console.error('Error creating course:', error);
    res.status(500).json({ 
      message: 'Failed to create course', 
      error: error.message 
    });
  }
});

// GET - Get all courses
app.get('/courses', async (req, res) => {
  try {
    const courses = await courseCollection.find().sort({ createdAt: -1 }).toArray();
    res.send(courses);
  } catch (error) {
    console.error('Error fetching courses:', error);
    res.status(500).json({ 
      message: 'Failed to fetch courses', 
      error: error.message 
    });
  }
});

// GET - Get single course by ID
app.get('/courses/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { ObjectId } = require('mongodb');
    const course = await courseCollection.findOne({ _id: new ObjectId(id) });
    
    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }
    
    res.send(course);
  } catch (error) {
    console.error('Error fetching course:', error);
    res.status(500).json({ 
      message: 'Failed to fetch course', 
      error: error.message 
    });
  }
});

// PATCH - Update course
app.patch('/courses/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    const { ObjectId } = require('mongodb');
    
    const result = await courseCollection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateData },
      { returnDocument: 'after' }
    );
    
    res.send(result);
  } catch (error) {
    console.error('Error updating course:', error);
    res.status(500).json({ 
      message: 'Failed to update course', 
      error: error.message 
    });
  }
});

// DELETE - Delete course
app.delete('/courses/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { ObjectId } = require('mongodb');
    const result = await courseCollection.deleteOne({ _id: new ObjectId(id) });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'Course not found' });
    }
    
    res.send({ message: 'Course deleted successfully' });
  } catch (error) {
    console.error('Error deleting course:', error);
    res.status(500).json({ 
      message: 'Failed to delete course', 
      error: error.message 
    });
  }
});

// ========== ENROLLMENT ROUTES ==========

// POST - Create enrollment request
app.post('/enrollments', async (req, res) => {
  try {
    const newEnrollment = req.body;
    
    // Check if already enrolled
    const existing = await enrollmentCollection.findOne({
      courseId: newEnrollment.courseId,
      studentId: newEnrollment.studentId
    });
    
    if (existing) {
      return res.status(400).json({ message: 'Already enrolled or pending' });
    }
    
    const result = await enrollmentCollection.insertOne(newEnrollment);
    res.send({ ...newEnrollment, _id: result.insertedId });
  } catch (error) {
    console.error('Error creating enrollment:', error);
    res.status(500).json({ 
      message: 'Failed to create enrollment', 
      error: error.message 
    });
  }
});

// GET - Get all enrollments (for admin)
app.get('/enrollments', async (req, res) => {
  try {
    const enrollments = await enrollmentCollection.find().sort({ enrolledAt: -1 }).toArray();
    res.send(enrollments);
  } catch (error) {
    console.error('Error fetching enrollments:', error);
    res.status(500).json({ 
      message: 'Failed to fetch enrollments', 
      error: error.message 
    });
  }
});

// GET - Get enrollments by student
app.get('/enrollments/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const enrollments = await enrollmentCollection.find({ studentId }).sort({ enrolledAt: -1 }).toArray();
    res.send(enrollments);
  } catch (error) {
    console.error('Error fetching student enrollments:', error);
    res.status(500).json({ 
      message: 'Failed to fetch enrollments', 
      error: error.message 
    });
  }
});

// PATCH - Update enrollment status
app.patch('/enrollments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const { ObjectId } = require('mongodb');
    
    const result = await enrollmentCollection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { status } },
      { returnDocument: 'after' }
    );
    
    res.send(result);
  } catch (error) {
    console.error('Error updating enrollment:', error);
    res.status(500).json({ 
      message: 'Failed to update enrollment', 
      error: error.message 
    });
  }
});

// DELETE - Delete enrollment
app.delete('/enrollments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { ObjectId } = require('mongodb');
    const result = await enrollmentCollection.deleteOne({ _id: new ObjectId(id) });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'Enrollment not found' });
    }
    
    res.send({ message: 'Enrollment deleted successfully' });
  } catch (error) {
    console.error('Error deleting enrollment:', error);
    res.status(500).json({ 
      message: 'Failed to delete enrollment', 
      error: error.message 
    });
  }
});

    await client.connect();
    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1});
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

app.get('/', (req, res) => {
  res.send('Hello World!')
})

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`)
})
