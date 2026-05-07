const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Serve static frontend files
app.use(express.static(__dirname));

// Fallback to index.html
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Initialize Google Generative AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

app.post('/api/chat', async (req, res) => {
    try {
        const { message, image, systemInstruction } = req.body;
        
        if (!message) {
            return res.status(400).json({ error: 'Message is required' });
        }

        // Use the gemini-2.5-flash model and apply personality if provided
        const modelParams = { model: "gemini-2.5-flash" };
        if (systemInstruction) {
            modelParams.systemInstruction = systemInstruction;
        }
        
        const model = genAI.getGenerativeModel(modelParams);
        
        let result;
        if (image && image.data) {
            const imagePart = {
                inlineData: {
                    data: image.data,
                    mimeType: image.mimeType
                }
            };
            result = await model.generateContent([message, imagePart]);
        } else {
            result = await model.generateContent(message);
        }
        
        const response = await result.response;
        const text = response.text();

        res.json({ reply: text });
    } catch (error) {
        console.error('Error calling Gemini API:', error);
        res.status(500).json({ error: 'Failed to generate response. Check your API key.' });
    }
});

app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
});
