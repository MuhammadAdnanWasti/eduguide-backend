const express = require('express')
const app = express()
const { MongoClient, ServerApiVersion } = require('mongodb');
const cors=require('cors')
const { GoogleGenerativeAI } = require('@google/generative-ai')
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
    const announcementCollection=client.db('eduguideai').collection('announcements')
    const practiceExamCollection=client.db('eduguideai').collection('practiceExams')
    const assignmentMCQCollection=client.db('eduguideai').collection('assignmentMCQs')
    const doubtCollection=client.db('eduguideai').collection('doubts')
    
    // Initialize Gemini AI
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
    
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

// POST - Create new submission (Phase 1)
app.post('/submissions', async (req, res) => {
  try {
    const newSubmission = {
      ...req.body,
      phase1Text: req.body.submissionText, // Keep backward compatibility
      phase1Status: 'pending',
      phase1Marks: null,
      phase1Feedback: null,
      phase2Status: 'not-started',
      phase2Answers: null,
      phase2Results: null,
      phase2Score: null,
      phase2MaxScore: 10,
      phase2SubmittedAt: null
    };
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

// PATCH - Grade a submission (Phase 1)
app.patch('/submissions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { marks, feedback, status, gradedAt } = req.body;
    
    const { ObjectId } = require('mongodb');
    const result = await submissionCollection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { 
        $set: { 
          phase1Marks: marks, 
          phase1Feedback: feedback, 
          phase1Status: status, 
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

// POST - Generate MCQs for assignment using Gemini
app.post('/assignments/:id/generate-mcqs', async (req, res) => {
  try {
    const { id } = req.params;
    const { ObjectId } = require('mongodb');
    
    // Get assignment details
    const assignment = await assignmentCollection.findOne({ _id: new ObjectId(id) });
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    // Check if MCQs already exist
    const existingMCQs = await assignmentMCQCollection.findOne({ assignmentId: id });
    if (existingMCQs) {
      return res.send(existingMCQs.questions);
    }

    // Generate MCQs using Gemini
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const prompt = `Generate exactly 10 multiple-choice questions about "${assignment.title}" in the subject of ${assignment.subject}. 
    
Assignment Description: ${assignment.description}

Requirements:
- Create 10 questions of varying difficulty
- Each question should have 4 options (A, B, C, D)
- Provide the correct answer for each question
- Questions should test understanding of the topic

Return ONLY a valid JSON array with this exact structure:
[
  {
    "question": "Question text here?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctAnswer": "A"
  }
]

No additional text, just the JSON array.`;

    const result = await model.generateContent(prompt);
    const response = result.response;
    let text = response.text();
    
    // Clean the response
    text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    
    const questions = JSON.parse(text);

    // Store MCQs in database
    await assignmentMCQCollection.insertOne({
      assignmentId: id,
      questions,
      generatedAt: new Date()
    });

    res.send(questions);
  } catch (error) {
    console.error('Error generating MCQs:', error);
    res.status(500).json({ 
      message: 'Failed to generate MCQs', 
      error: error.message 
    });
  }
});

// POST - Submit Phase 2 (MCQ answers) and get auto-graded
app.post('/submissions/:id/submit-phase2', async (req, res) => {
  try {
    const { id } = req.params;
    const { answers } = req.body; // answers is an array like ['A', 'B', 'C', 'D', ...]
    const { ObjectId } = require('mongodb');

    // Get the submission
    const submission = await submissionCollection.findOne({ _id: new ObjectId(id) });
    if (!submission) {
      return res.status(404).json({ message: 'Submission not found' });
    }

    // Get the MCQs for this assignment
    const mcqData = await assignmentMCQCollection.findOne({ assignmentId: submission.assignmentId });
    if (!mcqData) {
      return res.status(404).json({ message: 'MCQs not found for this assignment' });
    }

    const questions = mcqData.questions;

    // Calculate score
    let correctCount = 0;
    const results = answers.map((answer, index) => {
      const isCorrect = answer === questions[index].correctAnswer;
      if (isCorrect) correctCount++;
      return {
        questionIndex: index,
        studentAnswer: answer,
        correctAnswer: questions[index].correctAnswer,
        isCorrect
      };
    });

    const phase2Score = correctCount;
    const phase2MaxScore = questions.length;

    // Update submission with Phase 2 results
    const updatedSubmission = await submissionCollection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { 
        $set: { 
          phase2Answers: answers,
          phase2Results: results,
          phase2Score,
          phase2MaxScore,
          phase2SubmittedAt: new Date(),
          phase2Status: 'completed'
        } 
      },
      { returnDocument: 'after' }
    );

    res.send({
      score: phase2Score,
      maxScore: phase2MaxScore,
      results,
      submission: updatedSubmission
    });
  } catch (error) {
    console.error('Error submitting Phase 2:', error);
    res.status(500).json({ 
      message: 'Failed to submit Phase 2', 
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

// GET - Get featured courses only
app.get('/courses/featured', async (req, res) => {
  try {
    const featuredCourses = await courseCollection.find({ featured: true }).sort({ createdAt: -1 }).toArray();
    res.send(featuredCourses);
  } catch (error) {
    console.error('Error fetching featured courses:', error);
    res.status(500).json({ 
      message: 'Failed to fetch featured courses', 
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

// ============ ANNOUNCEMENT ROUTES ============

// POST - Create announcement
app.post('/announcements', async (req, res) => {
  try {
    const newAnnouncement = {
      ...req.body,
      publishedDate: new Date().toISOString(),
      createdAt: new Date().toISOString()
    };
    
    const result = await announcementCollection.insertOne(newAnnouncement);
    res.status(201).json({ 
      message: 'Announcement created successfully', 
      announcementId: result.insertedId 
    });
  } catch (error) {
    console.error('Error creating announcement:', error);
    res.status(500).json({ 
      message: 'Failed to create announcement', 
      error: error.message 
    });
  }
});

// GET - Get all announcements
app.get('/announcements', async (req, res) => {
  try {
    const announcements = await announcementCollection.find().sort({ publishedDate: -1 }).toArray();
    res.send(announcements);
  } catch (error) {
    console.error('Error fetching announcements:', error);
    res.status(500).json({ 
      message: 'Failed to fetch announcements', 
      error: error.message 
    });
  }
});

// GET - Get single announcement by ID
app.get('/announcements/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { ObjectId } = require('mongodb');
    const announcement = await announcementCollection.findOne({ _id: new ObjectId(id) });
    
    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found' });
    }
    
    res.send(announcement);
  } catch (error) {
    console.error('Error fetching announcement:', error);
    res.status(500).json({ 
      message: 'Failed to fetch announcement', 
      error: error.message 
    });
  }
});

// PATCH - Update announcement
app.patch('/announcements/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { ObjectId } = require('mongodb');
    const updateData = { ...req.body };
    delete updateData._id;
    
    const result = await announcementCollection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateData },
      { returnDocument: 'after' }
    );

    if (!result) {
      return res.status(404).json({ message: 'Announcement not found' });
    }

    res.json({ message: 'Announcement updated successfully', announcement: result });
  } catch (error) {
    console.error('Error updating announcement:', error);
    res.status(500).json({ 
      message: 'Failed to update announcement', 
      error: error.message 
    });
  }
});

// DELETE - Delete announcement
app.delete('/announcements/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { ObjectId } = require('mongodb');
    const result = await announcementCollection.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'Announcement not found' });
    }

    res.json({ message: 'Announcement deleted successfully' });
  } catch (error) {
    console.error('Error deleting announcement:', error);
    res.status(500).json({ 
      message: 'Failed to delete announcement', 
      error: error.message 
    });
  }
});


// ============ PRACTICE EXAM ROUTES ============

// POST - Generate practice exam questions
app.post('/practice-exam/generate', async (req, res) => {
  try {
    const { topic } = req.body;

    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const prompt = `Generate exactly 10 multiple choice questions about ${topic}. 

For each question, provide:
- The question text
- Four options (A, B, C, D)
- The correct answer (A, B, C, or D)

Format your response as a valid JSON array with this exact structure:
[
  {
    "question": "Question text here?",
    "options": {
      "A": "Option A text",
      "B": "Option B text",
      "C": "Option C text",
      "D": "Option D text"
    },
    "correctAnswer": "A"
  }
]

Make the questions challenging but fair, covering different aspects of ${topic}. Return ONLY the JSON array, no additional text.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    let text = response.text();
    
    // Clean up the response - remove markdown code blocks if present
    text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    
    const questions = JSON.parse(text);
    
    res.json({ questions });
  } catch (error) {
    console.error('Error generating practice exam:', error);
    res.status(500).json({ 
      message: 'Failed to generate practice exam', 
      error: error.message 
    });
  }
});

// POST - Submit practice exam and save result
app.post('/practice-exam/submit', async (req, res) => {
  try {
    const { studentId, studentName, studentEmail, topic, score, totalQuestions, answers, submittedAt } = req.body;

    const examResult = {
      studentId,
      studentName,
      studentEmail,
      topic,
      score,
      totalQuestions,
      percentage: (score / totalQuestions) * 100,
      answers,
      submittedAt: submittedAt || new Date().toISOString()
    };

    const result = await practiceExamCollection.insertOne(examResult);
    
    res.status(201).json({ 
      message: 'Exam result saved successfully', 
      resultId: result.insertedId,
      percentage: examResult.percentage
    });
  } catch (error) {
    console.error('Error saving exam result:', error);
    res.status(500).json({ 
      message: 'Failed to save exam result', 
      error: error.message 
    });
  }
});

// GET - Get all practice exam results for a student
app.get('/practice-exam/results/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const results = await practiceExamCollection.find({ studentId }).sort({ submittedAt: -1 }).toArray();
    res.send(results);
  } catch (error) {
    console.error('Error fetching exam results:', error);
    res.status(500).json({ 
      message: 'Failed to fetch exam results', 
      error: error.message 
    });
  }
});

// ============ CAREER ADVICE AI ROUTE ============

app.post('/career-advice', async (req, res) => {
  try {
    const { name, currentRole, currentCountry, skills, careerGoals } = req.body;

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const prompt = `You are a professional career advisor. Please provide personalized career advice based on the following information:

Name: ${name}
Current Role: ${currentRole}
Current Country: ${currentCountry}
Skills: ${skills}
Career Goals: ${careerGoals}

Please provide:
1. An assessment of their current position
2. Specific steps to achieve their career goals
3. Skills they should develop
4. Potential career paths
5. Industry trends relevant to their goals
6. Networking and professional development recommendations

Make the advice detailed, actionable, and encouraging.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    res.json({ advice: text });
  } catch (error) {
    console.error('Error generating career advice:', error);
    res.status(500).json({ 
      message: 'Failed to generate career advice', 
      error: error.message 
    });
  }
});

// ============ DOUBT SOLVER AI ROUTE ============

app.post('/doubt-solver', async (req, res) => {
  try {
    const { image, studentId, studentName, studentEmail } = req.body;

    if (!image) {
      return res.status(400).json({ message: 'Image is required' });
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    // Create the content with both text and image
    const prompt = `You are an expert tutor helping students solve their academic questions. 
    
Analyze the question in the uploaded image carefully and provide:

1. **Problem Statement**: Clearly state what the question is asking
2. **Step-by-Step Solution**: Break down the solution into clear, numbered steps
3. **Detailed Explanation**: Explain the reasoning behind each step
4. **Final Answer**: Provide the final answer clearly
5. **Key Concepts**: List the key concepts or formulas used
6. **Tips**: Provide helpful tips or common mistakes to avoid

Format your response in a clear, educational manner using markdown formatting for better readability.
Use headings, bullet points, and code blocks where appropriate.`;

    const imagePart = {
      inlineData: {
        data: image,
        mimeType: 'image/jpeg'
      }
    };

    const result = await model.generateContent([prompt, imagePart]);
    const response = await result.response;
    const solution = response.text();

    // Save doubt and solution to database
    const doubtRecord = {
      studentId,
      studentName,
      studentEmail,
      imageData: image,
      solution,
      solvedAt: new Date().toISOString(),
      createdAt: new Date().toISOString()
    };

    const dbResult = await doubtCollection.insertOne(doubtRecord);

    res.json({ 
      solution,
      studentId,
      studentName,
      studentEmail,
      solvedAt: doubtRecord.solvedAt,
      doubtId: dbResult.insertedId
    });
  } catch (error) {
    console.error('Error solving doubt:', error);
    res.status(500).json({ 
      message: 'Failed to solve doubt', 
      error: error.message 
    });
  }
});

// GET - Get all doubts for a specific student
app.get('/doubts/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const doubts = await doubtCollection.find({ studentId }).sort({ solvedAt: -1 }).toArray();
    res.send(doubts);
  } catch (error) {
    console.error('Error fetching doubts:', error);
    res.status(500).json({ 
      message: 'Failed to fetch doubts', 
      error: error.message 
    });
  }
});

// GET - Get single doubt by ID
app.get('/doubts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { ObjectId } = require('mongodb');
    const doubt = await doubtCollection.findOne({ _id: new ObjectId(id) });
    
    if (!doubt) {
      return res.status(404).json({ message: 'Doubt not found' });
    }
    
    res.send(doubt);
  } catch (error) {
    console.error('Error fetching doubt:', error);
    res.status(500).json({ 
      message: 'Failed to fetch doubt', 
      error: error.message 
    });
  }
});

// DELETE - Delete a doubt
app.delete('/doubts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { ObjectId } = require('mongodb');
    const result = await doubtCollection.deleteOne({ _id: new ObjectId(id) });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'Doubt not found' });
    }
    
    res.send({ message: 'Doubt deleted successfully' });
  } catch (error) {
    console.error('Error deleting doubt:', error);
    res.status(500).json({ 
      message: 'Failed to delete doubt', 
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
