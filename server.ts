import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

// JSON parser
app.use(express.json());

// Lazy-initialized Gemini Client
let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      console.warn("WARNING: GEMINI_API_KEY is not defined in the environment variables.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key || "",
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// REST API routes first
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// 1. Suggest/Polish Professional Summary
app.post("/api/ai/suggest-summary", async (req, res) => {
  try {
    const { title, experiences, skills, language = "en" } = req.body;
    const ai = getAiClient();
    
    let prompt = "";
    if (language === "ar") {
      prompt = `أنت كاتب سيرة ذاتية خبير باللغة العربية. قم بصياغة ملخص مهني جذاب ومقنع وقوي (بين 3 إلى 5 جمل) ليوضع في أعلى السيرة الذاتية.
المسمى الوظيفي: ${title || "غير محدد"}
الخبرات السابقة: ${JSON.stringify(experiences || "")}
المهارات: ${JSON.stringify(skills || "")}

المتطلبات:
- اكتب باللغة العربية الفصحى السليمة والخالية من الأخطاء الإملائية والترجمة الركيكة.
- ركّز على نقاط القوة والقيمة المضافة التي تقدمها هذه الخلفية المهنية.
- لا تذكر أسماء أشخاص محددين أو عبارات مؤقتة.
- اكتب الفقرة مباشرة دون أي مقدمات أو تحيات أو هوامش.`;
    } else if (language === "fr") {
      prompt = `Tu es un rédacteur de CV expert. Rédige un résumé professionnel captivant, percutant et élégant (3 à 5 phrases) pour le haut du CV.
Titre professionnel : ${title || "Non spécifié"}
Expérience professionnelle : ${JSON.stringify(experiences || "")}
Compétences : ${JSON.stringify(skills || "")}

Exigences :
- Écris dans un français impeccable, fluide et très professionnel.
- Mets en valeur l'expertise méthodologique ou technique et la valeur ajoutée apportée au business.
- Retourne uniquement le texte du résumé, sans formule d'introduction ou de conclusion.`;
    } else {
      prompt = `You are an expert CV/resume writer. Craft a highly compelling, professional, and impact-driven professional summary (3-5 sentences) tailored for the top of the resume.
Job Title: ${title || "Not specified"}
Experience background: ${JSON.stringify(experiences || "")}
Skills mentioned: ${JSON.stringify(skills || "")}

Requirements:
- Written in excellent, polished, and action-oriented corporate English.
- Focus strictly on highlighting technical/strategic strengths, leadership values, and achievements.
- Respond with the plain-text paragraph directly. Do NOT include greetings, intro, or wrap-up texts.`;
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.7,
      }
    });

    res.json({ result: response.text?.trim() });
  } catch (error: any) {
    console.error("Error in suggest-summary:", error);
    res.status(500).json({ error: error.message || "Failed to generate summary" });
  }
});

// 2. Improve/Polish Job Experience Description (Bullet points planner)
app.post("/api/ai/improve-experience", async (req, res) => {
  try {
    const { jobTitle, company, description, language = "en" } = req.body;
    const ai = getAiClient();
    
    let prompt = "";
    if (language === "ar") {
      prompt = `أنت خبير صياغة سير ذاتية دولية ومحترفة. قم بتحسين صياغة المهام والانجازات الوظيفية التالية لتكون قوية ومبنية على مبدأ الإنجاز والمسؤوليات (Action-oriented / Impact-driven).
المسمى الوظيفي: ${jobTitle} في شركة ${company || "غير محددة"}
الوصف الأصلي: ${description}

المتطلبات:
- حوّل الوصف إلى نقاط واضحة ومقنعة تبدأ بأفعال قوية (مثال: تصميم، تطوير، قيادة، إدارة).
- حافظ على اللغة العربية الفصحى الأنيقة والجذابة.
- استخدم الرمز • لفصل النقاط في أسطر منفصلة.
- لا تضف أي نص تمهيدي أو تعليقات جانبية، اكتب النقاط المحسنة فوراً.`;
    } else if (language === "fr") {
      prompt = `Tu es un expert en recrutement et en rédaction de CV. Améliore la description d'expérience suivante pour la rendre dynamique, orientée résultats et percutante (utilisation de verbes d'action, description de réalisations chiffrées ou qualitatives).
Poste : ${jobTitle} chez ${company || "Non spécifié"}
Description initiale : ${description}

Exigences :
- Présente cela sous forme de puces claires commençant par un symbole •.
- Utilise des verbes d'action forts (ex: Conduire, Optimiser, Établir, Développer, Gérer).
- Écris dans un français irréprochable et professionnel.
- Retourne uniquement les puces générées directement.`;
    } else {
      prompt = `You are an elite career development strategist and CV writer. Enhance the following work experience description to make it highly dynamic, action-oriented, and accomplishments-focused (utilize STAR/CAR methods: Action verbs + Context + Result).
Job Title: ${jobTitle} at ${company || "Not specified"}
Original Description: ${description}

Requirements:
- List them under clear bullet points separated with • on new lines.
- Use strong corporate action verbs (e.g. Pioneered, Streamlined, Spearheaded, Engineered, Optimized).
- Ensure the quality is top-tier ATS friendly.
- Deliver ONLY the improved bullets directly, with no extra commentary or introductory chatter.`;
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.7,
      }
    });

    res.json({ result: response.text?.trim() });
  } catch (error: any) {
    console.error("Error in improve-experience:", error);
    res.status(500).json({ error: error.message || "Failed to generate experience points" });
  }
});

// 3. Suggest Relevant Technical and Soft Skills based on Professional Title
app.post("/api/ai/suggest-skills", async (req, res) => {
  try {
    const { title, language = "en" } = req.body;
    const ai = getAiClient();
    
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Provide a list of professional skills for a candidate with the professional title: "${title}".
Return exactly 8 technical skills (hard skills) and 5 soft skills relevant to this profession.
The response must be in ${language === 'fr' ? 'French' : language === 'ar' ? 'Arabic' : 'English'} language.
Make sure the terms are modern and precise. Return it strictly in JSON format as defined below.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            technicalSkills: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Array of exactly 8 core technical hard skills relevant to the title."
            },
            softSkills: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Array of exactly 5 soft interpersonal skills relevant to the title."
            }
          },
          required: ["technicalSkills", "softSkills"]
        }
      }
    });

    res.json(JSON.parse(response.text?.trim() || "{}"));
  } catch (error: any) {
    console.error("Error in suggest-skills:", error);
    res.status(500).json({ error: error.message || "Failed to suggest skills" });
  }
});

// 4. Translate resume data
app.post("/api/ai/translate", async (req, res) => {
  try {
    const { text, targetLanguage, sourceLanguage = "auto" } = req.body;
    if (!text || !text.trim()) {
      return res.json({ result: "" });
    }
    
    const ai = getAiClient();
    let prompt = `Translate the following CV/resume content from ${sourceLanguage} to ${targetLanguage === 'fr' ? 'French' : targetLanguage === 'ar' ? 'Arabic' : 'English'}.
Make sure to keep the professional tone, specialized terminology, bullet points formatting (such as • or newline layouts), and any industry acronyms exactly as appropriate in CV writing.
If the target is Arabic, use professional Standard Arabic (الفصحى).
Return strictly the translated text, do not add any quotes, greetings, or prefixes like "Translation:".

Text to translate:
"""
${text}
"""`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.3,
      }
    });

    res.json({ result: response.text?.trim() });
  } catch (error: any) {
    console.error("Error in translation api:", error);
    res.status(500).json({ error: error.message || "Failed to translate content" });
  }
});

// 5. Suggest Job Titles based on a simple work description
app.post("/api/ai/suggest-titles", async (req, res) => {
  try {
    const { description, language = "en" } = req.body;
    if (!description || !description.trim()) {
      return res.json({ titles: [] });
    }
    const ai = getAiClient();
    const prompt = `Given the following description of a person's work: "${description}". Suggest exactly 5 highly professional, industry-standard, and ATS-friendly job titles. The output language must be ${language === 'fr' ? 'French' : language === 'ar' ? 'Arabic' : 'English'}. Return strictly in JSON format.`;
    
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            titles: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Array of exactly 5 highly professional job titles."
            }
          },
          required: ["titles"]
        }
      }
    });
    res.json(JSON.parse(response.text?.trim() || "{}"));
  } catch (error: any) {
    console.error("Error in suggest-titles:", error);
    res.status(500).json({ error: error.message || "Failed to suggest job titles" });
  }
});

// 6. Suggest Standardized Diplomas based on field of study and level
app.post("/api/ai/suggest-diplomas", async (req, res) => {
  try {
    const { fieldOfStudy, degreeLevel, language = "en" } = req.body;
    if (!fieldOfStudy || !fieldOfStudy.trim()) {
      return res.json({ diplomas: [] });
    }
    const ai = getAiClient();
    const prompt = `Given the field of study "${fieldOfStudy}" and study level/degree level "${degreeLevel || "any"}", suggest exactly 5 realistic, standardized, and internationally recognized diploma or degree names in ${language === 'fr' ? 'French' : language === 'ar' ? 'Arabic' : 'English'}. Return strictly in JSON format.`;
    
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            diplomas: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Array of exactly 5 standardized diplomas/degrees."
            }
          },
          required: ["diplomas"]
        }
      }
    });
    res.json(JSON.parse(response.text?.trim() || "{}"));
  } catch (error: any) {
    console.error("Error in suggest-diplomas:", error);
    res.status(500).json({ error: error.message || "Failed to suggest diplomas" });
  }
});

// 7. Translate/Adapt Diploma name
app.post("/api/ai/translate-diploma", async (req, res) => {
  try {
    const { diplomaName, targetLanguage = "en" } = req.body;
    if (!diplomaName || !diplomaName.trim()) {
      return res.json({ translations: [] });
    }
    const ai = getAiClient();
    const prompt = `Translate or adapt the diploma/degree name "${diplomaName}" into a standard professional equivalent in target language: ${targetLanguage === 'fr' ? 'French' : targetLanguage === 'ar' ? 'Arabic' : 'English'}. Suggest exactly 3 common standard equivalents. Return strictly in JSON format.`;
    
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            translations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Array of exactly 3 standard equivalent translations."
            }
          },
          required: ["translations"]
        }
      }
    });
    res.json(JSON.parse(response.text?.trim() || "{}"));
  } catch (error: any) {
    console.error("Error in translate-diploma:", error);
    res.status(500).json({ error: error.message || "Failed to translate diploma" });
  }
});

// 8. Smart Suggestions for an empty input/field
app.post("/api/ai/smart-suggestions", async (req, res) => {
  try {
    const { fieldName, context = {}, language = "en" } = req.body;
    const ai = getAiClient();
    const prompt = `The user has an empty "${fieldName}" field in their resume. Based on the current candidate context: ${JSON.stringify(context)}, suggest exactly 3 tailored, highly convincing options or examples to help them fill this field. Keep them realistic, professional, and high-quality. The output language must be ${language === 'fr' ? 'French' : language === 'ar' ? 'Arabic' : 'English'}. Return strictly in JSON format.`;
    
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Array of exactly 3 tailored suggestions."
            }
          },
          required: ["suggestions"]
        }
      }
    });
    res.json(JSON.parse(response.text?.trim() || "{}"));
  } catch (error: any) {
    console.error("Error in smart-suggestions:", error);
    res.status(500).json({ error: error.message || "Failed to get smart suggestions" });
  }
});

// 9. Work Experience Bullet/Responsibility Generator
app.post("/api/ai/generate-experience-bullets", async (req, res) => {
  try {
    const { jobTitle, industry, companyType, language = "en" } = req.body;
    if (!jobTitle || !jobTitle.trim()) {
      return res.json({ bullets: [] });
    }
    const ai = getAiClient();
    const prompt = `You are an elite career development strategist. Generate professional bullet-pointed tasks & achievements (exactly 4 items) for a resume.
Position: ${jobTitle}
Industry: ${industry || "General"}
Company Type: ${companyType || "Standard"}
Target Language: ${language === 'fr' ? 'French' : language === 'ar' ? 'Arabic' : 'English'}.

Requirements:
- Use action verbs and highlight results/responsibilities professionally.
- Keep each item to 1 concise sentence.
- Return directly in JSON format matching the schema.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            bullets: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Exactly 4 high-quality professional bullet points."
            }
          },
          required: ["bullets"]
        }
      }
    });
    res.json(JSON.parse(response.text?.trim() || "{}"));
  } catch (error: any) {
    console.error("Error in generate-experience-bullets:", error);
    res.status(500).json({ error: error.message || "Failed to generate bullets" });
  }
});

// 10. Improve professional text block
app.post("/api/ai/improve-text", async (req, res) => {
  try {
    const { text, fieldName = "description", language = "en" } = req.body;
    if (!text || !text.trim()) {
      return res.json({ improvedText: "" });
    }
    const ai = getAiClient();
    const prompt = `You are a professional resume writer of outstanding talent. Please improve the following text, which belongs to a resume field ("${fieldName}").
Original Text:
"${text}"

Your goal is to:
1. Correct any grammar mistakes.
2. Significantly enhance professionalism, style, and tone (make it sound extremely impressive to selective recruiters).
3. Keep the original core meaning, achievements, and facts exactly the same (do not invent or change facts).
4. Format properly (if there are bullet points, keep bullet points. If a paragraph, keep a paragraph).

Output language: ${language === 'fr' ? 'French' : language === 'ar' ? 'Arabic' : 'English'}.
Provide ONLY the improved text directly. No preamble, no quotes, no conversational comments.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.5,
      }
    });
    res.json({ improvedText: response.text?.trim() || text });
  } catch (error: any) {
    console.error("Error in improve-text:", error);
    res.status(500).json({ error: error.message || "Failed to improve text" });
  }
});

// 11. Translate full resume JSON structure
app.post("/api/ai/translate-full-resume", async (req, res) => {
  try {
    const { resumeData, targetLanguage } = req.body;
    if (!resumeData) {
      return res.status(400).json({ error: "Missing resumeData" });
    }
    const ai = getAiClient();
    const targetLanguageName = targetLanguage === 'fr' ? 'French' : targetLanguage === 'ar' ? 'Arabic' : 'English';
    
    const prompt = `You are a certified professional translator specializing in CVs and resumes.
Translate the following resume data from its current language into ${targetLanguageName}.

CRITICAL TRANSLATION INSTRUCTIONS:
1. Keep technical/proper terms like emails, telephone numbers, links, portfolios, names of people (firstName, lastName), and actual dates (startDate, endDate) EXACTLY as they are.
2. Professional Titles, Professional Summaries, Job Titles, Companies (unless proprietary), Institutions, Degrees, Certification Names, Skills, Language Levels, Interests, and Descriptions MUST be elegantly translated into ${targetLanguageName} using correct standard resume terminologies.
3. The output MUST be a valid JSON object matching the exact keys, types, and nested list structure of the input JSON. Do not add or remove any keys.
4. Also set the top-level "language" field of the JSON to "${targetLanguage}".

Input Resume JSON:
${JSON.stringify(resumeData)}

Output standard professionally translated JSON directly. Do not wrap in markdown \`\`\`json blocks.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });
    
    const resultText = response.text?.trim() || "{}";
    const parsedResult = JSON.parse(resultText);
    res.json(parsedResult);
  } catch (error: any) {
    console.error("Error in translate-full-resume:", error);
    res.status(500).json({ error: error.message || "Failed to translate full resume" });
  }
});

// 12. One-click resume quality repair (spelling, grammar, duplicates, formatting)
app.post("/api/ai/one-click-repair", async (req, res) => {
  try {
    const { resumeData } = req.body;
    if (!resumeData) {
      return res.status(400).json({ error: "Missing resumeData" });
    }
    const ai = getAiClient();
    const prompt = `You are an elite proofreader and CV formatting corrector.
Please polish, proofread and repair the following resume JSON.

TASKS TO CHOOSE FROM & ACTIVATE:
1. Fix all spelling errors, grammatical mistakes, and typos in the titles, summaries, descriptions, and lists (supporting English, French, and Arabic).
2. standardise format consistency: make sure sentence/bullet listings are styled identically (e.g. capitalize the first letter, correct misplaced spacing).
3. Detect and remove duplicated skills, interests or duplicated text phrases.
4. Preserve the entire JSON structure exactly. Do NOT invent new companies, schools, dates, names, or addresses. Keep the original facts intact.

Input Resume JSON:
${JSON.stringify(resumeData)}

Output the standard proofread and repaired JSON directly. Do not wrap in markdown \`\`\`json blocks.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });

    const parsed = JSON.parse(response.text?.trim() || "{}");
    res.json(parsed);
  } catch (error: any) {
    console.error("Error in one-click-repair:", error);
    res.status(500).json({ error: error.message || "Failed to proofread and repair resume" });
  }
});

// 13. Job Offer Analyzer - Paste job offer to extract structured requirements
app.post("/api/ai/analyze-job", async (req, res) => {
  try {
    const { jobText, language = "en" } = req.body;
    if (!jobText || !jobText.trim()) {
      return res.status(400).json({ error: "Missing job offer text" });
    }
    const ai = getAiClient();
    const prompt = `You are an elite corporate recruiter. Parse and analyze the following job description text.
Extract information into structured properties:
- jobTitle (the official, normalized title of this job)
- requiredSkills (list of absolute required technical/hard skills or platforms)
- preferredSkills (list of soft/technical preferred or optional skills mentioned)
- responsibilities (list of primary duties and daily tasks)
- education (degree, certification or diploma requirement)
- experience (years or level of relevant experience required)
- languages (languages required or helpful)

Respond strictly in the requested JSON structure. Keep description concise, professional, and matching the language (${language}).

Job Description Text:
${jobText}

Respond ONLY with valid JSON. Do not write any prefix, suffix, or markdown formatting blocks.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            jobTitle: { type: Type.STRING },
            requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            preferredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            responsibilities: { type: Type.ARRAY, items: { type: Type.STRING } },
            education: { type: Type.STRING },
            experience: { type: Type.STRING },
            languages: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["jobTitle", "requiredSkills", "preferredSkills", "responsibilities", "education", "experience", "languages"]
        }
      }
    });

    const parsed = JSON.parse(response.text?.trim() || "{}");
    res.json(parsed);
  } catch (error: any) {
    console.error("Error in analyze-job:", error);
    res.status(500).json({ error: error.message || "Failed to analyze job description" });
  }
});

// 14. Resume-to-Job Matching and Requirements Detector
app.post("/api/ai/match-job", async (req, res) => {
  try {
    const { resumeData, analyzedJob, language = "en" } = req.body;
    if (!resumeData || !analyzedJob) {
      return res.status(400).json({ error: "Missing required resumeData or analyzedJob data" });
    }
    const ai = getAiClient();
    
    const prompt = `You are an advanced ATS (Applicant Tracking System) optimizer and career consultant.
Compare the applicant's resume with the target job offer details.

Applicant's Resume:
${JSON.stringify(resumeData)}

Target Job Offer requirements:
${JSON.stringify(analyzedJob)}

Your tasks:
1. Calculate a visual ATS overall Match Score (0 - 100) based on real skills, experience and education alignment.
2. Formulate breakdowns for Skills, Experience, Education, and Languages matches, each with an integer score (0-100) and a brief bilingual/localized explanation in ${language}.
3. Detect absolute missing skills, certifications, and technical qualifications that are specified in requiredSkills or preferredSkills but missing from the resume.
4. Prepare list of 'Suggested Skills to Learn' (e.g., Advanced Excel, Project Management, CRM Software, Agile) and actionable improvements to boost the candidate's chances.

Output strictly in valid JSON matching the schema parameters, translated appropriately for language: "${language}".

Respond ONLY with valid JSON. Do not write any preamble or wrappers outside of the JSON object.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            matchScore: { type: Type.INTEGER },
            skillsMatch: {
              type: Type.OBJECT,
              properties: { score: { type: Type.INTEGER }, explanation: { type: Type.STRING } },
              required: ["score", "explanation"]
            },
            experienceMatch: {
              type: Type.OBJECT,
              properties: { score: { type: Type.INTEGER }, explanation: { type: Type.STRING } },
              required: ["score", "explanation"]
            },
            educationMatch: {
              type: Type.OBJECT,
              properties: { score: { type: Type.INTEGER }, explanation: { type: Type.STRING } },
              required: ["score", "explanation"]
            },
            languageMatch: {
              type: Type.OBJECT,
              properties: { score: { type: Type.INTEGER }, explanation: { type: Type.STRING } },
              required: ["score", "explanation"]
            },
            explanation: { type: Type.STRING },
            missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingCertifications: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingQualifications: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestedSkillsToLearn: { type: Type.ARRAY, items: { type: Type.STRING } },
            actionPlan: { type: Type.STRING }
          },
          required: ["matchScore", "skillsMatch", "experienceMatch", "educationMatch", "languageMatch", "explanation", "missingSkills", "missingCertifications", "missingQualifications", "suggestedSkillsToLearn", "actionPlan"]
        }
      }
    });

    const parsed = JSON.parse(response.text?.trim() || "{}");
    res.json(parsed);
  } catch (error: any) {
    console.error("Error in match-job:", error);
    res.status(500).json({ error: error.message || "Failed to compare resume with job" });
  }
});

// 15. Automatic Resume Adaptation (Strict non-fabrication engine)
app.post("/api/ai/adapt-resume", async (req, res) => {
  try {
    const { resumeData, analyzedJob, language = "en" } = req.body;
    if (!resumeData || !analyzedJob) {
      return res.status(400).json({ error: "Missing resumeData or analyzedJob" });
    }
    const ai = getAiClient();

    const prompt = `You are a specialist resume writer. Your task is to customize, adjust, and adapt the candidate's resume to match the target job description naturally.
    
CRITICAL SECURITY MANDATE - TRUTH-PRESERVING RESTRICTIONS:
1. NEVER invent any work experiences, institutions, companies, titles, dates, or certifications.
2. NEVER add fake certifications or degrees the user has not claimed.
3. NEVER add languages the user does not speak.
4. You CAN reorder/re-prioritize the existing skills list to highlight relevant keywords.
5. You CAN refine the wording of the existing summary to reflect the job requirements.
6. You CAN rewrite and clean up existing experience descriptions/bullets to emphasize relevant tasks already claimed. Do not fabulate new actions.

Provide:
- adaptedSummary (the refined corporate professional summary tailored to the job description highlights)
- adaptedSkills (the optimal re-ordered skills list putting relevant key attributes first)
- adaptedExperiences (the list of experiences with optimized, keyword-enriched bullet descriptions)

Respond strictly in correct JSON format.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            adaptedSummary: { type: Type.STRING },
            adaptedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            adaptedExperiences: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  description: { type: Type.STRING }
                },
                required: ["id", "description"]
              }
            }
          },
          required: ["adaptedSummary", "adaptedSkills", "adaptedExperiences"]
        }
      }
    });

    const parsed = JSON.parse(response.text?.trim() || "{}");
    res.json(parsed);
  } catch (error: any) {
    console.error("Error in adapt-resume:", error);
    res.status(500).json({ error: error.message || "Failed to adapt resume to job" });
  }
});

// 16. AI Cover Letter Generator (English, French, Arabic + Styles: Formal, Modern, Professional)
app.post("/api/ai/generate-cover-letter", async (req, res) => {
  try {
    const { resumeData, analyzedJob, language = "en", style = "professional" } = req.body;
    if (!resumeData || !analyzedJob) {
      return res.status(400).json({ error: "Missing required resumeData or analyzedJob information" });
    }
    const ai = getAiClient();
    
    let prompt = "";
    if (language === "ar") {
      prompt = `أنت خبير توظيف ومستشار كتابة خطابات تغطية (Cover Letter) احترافية باللغة العربية.
قم بإنشاء خطاب تغطية مخصص ومبهر بناءً على السيرة الذاتية وعرض العمل التالي.

الأسلوب المطلوب: ${style === "formal" ? "رسمي وتقليدي بعبارات فخمة" : style === "modern" ? "حديث ومبتكر يركز على الشغف والرشاقة" : "مهني وعملي متزن بليغ"}

بيانات المتقدم:
الاسم: ${resumeData.personalInfo?.firstName} ${resumeData.personalInfo?.lastName}
العنوان الوظيفي الحالي: ${resumeData.personalInfo?.title || ""}
الخبرات السابقة: ${JSON.stringify(resumeData.workExperiences || [])}
المهارات: ${JSON.stringify(resumeData.technicalSkills || [])}

تفاصيل عرض العمل المستهدف:
المسمى: ${analyzedJob.jobTitle}
المهارات المطلوبة: ${JSON.stringify(analyzedJob.requiredSkills || [])}

المتطلبات الهيكلية للخطاب:
- رأس الخطاب (اسم المتقدم، وسائل الاتصال في الأعلى إذا لزم بشكل نصي منسق).
- تحية افتتاحية رسمية تلائم الشركة.
- فقرة أولى جاذبة تبين التقديم على منصب ${analyzedJob.jobTitle}.
- فقرة تشرح صلة المهارات الحالية بمتطلبات العمل مع الاستشهاد ببعض إنجازاته دون المبالغة أو الاختلاق.
- خاتمة تعبر عن الشغف لمقابلة شخصية وتوقيع نهائي أنيق.
- لا تضع علامات أو هوامش تعليقية، رد بنص الخطاب المكتوب بدقة ومباشرة.`;
    } else if (language === "fr") {
      prompt = `Tu es un expert RH et rédacteur professionnel de lettres de motivation.
Rédige une lettre de motivation captivante, personnalisée et extrêmement professionnelle en français, basée sur le CV du candidat et l'offre d'emploi analysée.

Style sélectionné : ${style === "formal" ? "Classique, formel et académique" : style === "modern" ? "Moderne, dynamique, mettant l'accent sur la culture d'entreprise et l'adaptabilité" : "Professionnel, direct et orienté vers l'impact"}

Informations candidat :
Nom : ${resumeData.personalInfo?.firstName} ${resumeData.personalInfo?.lastName}
Poste actuel : ${resumeData.personalInfo?.title || ""}
Expériences d'origine : ${JSON.stringify(resumeData.workExperiences || [])}
Compétences : ${JSON.stringify(resumeData.technicalSkills || [])}

Informations du poste cible :
Titre : ${analyzedJob.jobTitle}
Compétences clés : ${JSON.stringify(analyzedJob.requiredSkills || [])}

Directives de rédaction :
- Crée une lettre complète au format professionnel structuré (En-tête, Objet du courrier, Salutations, Corps de texte de 3-4 paragraphes, Formule de politesse soignée et Signature).
- Ne crée pas de fausses informations (pas d'autres entreprises, écoles ou dates que celles fournies dans le CV).
- Écris dans un français élégant, captivant et sans aucune faute.
- Retourne uniquement le texte de la lettre directement sans fioritures extérieures.`;
    } else {
      prompt = `You are a professional HR advisor and executive cover letter speechwriter.
Draft a highly persuasive, personalized cover letter in English matching the requested style based on the candidate's resume and the target job description.

Requested Style: ${style === "formal" ? "Formal, corporate, authoritative, traditional" : style === "modern" ? "Modern, passionate, engaging, storytelling-driven" : "Professional, output-driven, balanced"}

Candidate facts:
Name: ${resumeData.personalInfo?.firstName} ${resumeData.personalInfo?.lastName}
Title: ${resumeData.personalInfo?.title}
Experiences: ${JSON.stringify(resumeData.workExperiences || [])}
Skills: ${JSON.stringify(resumeData.technicalSkills || [])}

Job description details:
Target Title: ${analyzedJob.jobTitle}
Required skills context: ${JSON.stringify(analyzedJob.requiredSkills || [])}

Formatting guidelines:
- Include a complete professional layout: Candidate heading placeholder, Date, Recipient Salutation, 3-4 compelling thematic paragraphs, Call-to-action for an interview, professional closing, and candidate's name.
- Write with strong, clear, modern wording. Do NOT hallucinate names of companies, universities, or qualifications the candidate does not have.
- Deliver ONLY the typed letter content directly, with no extra code blocks, tags, or explanation bubbles.`;
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.75,
      }
    });

    res.json({ coverLetter: response.text?.trim() });
  } catch (error: any) {
    console.error("Error in generate-cover-letter:", error);
    res.status(500).json({ error: error.message || "Failed to generate cover letter" });
  }
});

// 17. Interview Preparation Assistant (Questions, Answers, Strengths, Topics)
app.post("/api/ai/generate-interview-prep", async (req, res) => {
  try {
    const { resumeData, analyzedJob, language = "en" } = req.body;
    if (!resumeData || !analyzedJob) {
      return res.status(400).json({ error: "Missing required resumeData or analyzedJob information" });
    }
    const ai = getAiClient();

    const prompt = `You are an elite interview coach and industrial psychologist.
Develop a personalized interview preparation guide based on the candidate's profile and the target role details.

Candidate Profile:
${JSON.stringify(resumeData)}

Job Description:
${JSON.stringify(analyzedJob)}

Create:
1. At least 3 common behavioral/situational interview questions based on the candidate's background, together with an impressive 'suggestedAnswer' using the STAR method (Situation, Task, Action, Result).
2. At least 3 technical or job-specific questions designed for the role of "${analyzedJob.jobTitle}" and the skills expected, together with rich 'suggestedAnswer' specifications.
3. A list of key 'strengthsToHighlight' directly tying the candidate's real milestones to what the job demands.
4. Specific 'topicsToPrepare' or review before the interview (such as standard methodologies, metrics, domain concepts).

Deliver your advice in structured JSON corresponding to the requested schema. The language of the questions and answers must be: "${language}".`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            commonQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  suggestedAnswer: { type: Type.STRING }
                },
                required: ["question", "suggestedAnswer"]
              }
            },
            technicalQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  suggestedAnswer: { type: Type.STRING }
                },
                required: ["question", "suggestedAnswer"]
              }
            },
            strengthsToHighlight: { type: Type.ARRAY, items: { type: Type.STRING } },
            topicsToPrepare: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["commonQuestions", "technicalQuestions", "strengthsToHighlight", "topicsToPrepare"]
        }
      }
    });

    const parsed = JSON.parse(response.text?.trim() || "{}");
    res.json(parsed);
  } catch (error: any) {
    console.error("Error in generate-interview-prep:", error);
    res.status(500).json({ error: error.message || "Failed to generate interview guide" });
  }
});

// Setup Vite Dev Server / Static Asset Serving
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Setting up Vite in Development Mode...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Setting up Server in Production Mode...");
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Access the application locally or via AI Studio proxy.`);
  });
}

startServer();
