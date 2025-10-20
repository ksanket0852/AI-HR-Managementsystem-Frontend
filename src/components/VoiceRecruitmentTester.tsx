import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Send,
  User,
  Bot,
  Play,
  Pause,
  Download
} from 'lucide-react';
import Button from '../components/Button';
import Card from '../components/Card';
import { useAuthStore } from '../stores/authStore';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  audioUrl?: string;
}

interface CandidateAnalysis {
  skillsDetected: string[];
  fitScore: number;
  communicationTone: string;
  recommendedAction: string;
  strengths: string[];
  concerns: string[];
  experienceMatch: number;
  culturalFit: number;
  technicalSkills: string[];
  softSkills: string[];
  confidenceLevel: number;
  responseQuality: number;
}

const VoiceRecruitmentTester: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentMessage, setCurrentMessage] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<CandidateAnalysis | null>(null);
  const [conversationPhase, setConversationPhase] = useState('greeting');
  const [sessionId] = useState(`test-session-${Date.now()}`);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Get authentication state from the store
  const { token, isAuthenticated } = useAuthStore();

  // Dummy candidate data for testing
  const dummyCandidate = {
    id: 'test-candidate-1',
    firstName: 'John',
    lastName: 'Doe',
    email: 'john.doe@example.com',
    skills: ['React', 'Node.js', 'TypeScript', 'MongoDB'],
    experience: 5,
    linkedinUrl: 'https://linkedin.com/in/johndoe'
  };

  const dummyJob = {
    id: 'test-job-1',
    title: 'Senior Full Stack Developer',
    requirements: ['React', 'Node.js', 'TypeScript', '5+ years experience'],
    skills: ['React', 'Node.js', 'TypeScript', 'MongoDB', 'AWS'],
    experienceMin: 3,
    experienceMax: 7
  };

  useEffect(() => {
    // Initialize with a welcome message
    const welcomeMessage: ChatMessage = {
      id: 'welcome',
      role: 'assistant',
      content: isAuthenticated
        ? `Hello ${dummyCandidate.firstName}! Welcome to our AI recruitment interview. I'm here to learn more about your background and experience with ${dummyJob.title}. Are you ready to begin?`
        : 'Please log in to use the voice recruitment features.',
      timestamp: new Date()
    };
    setMessages([welcomeMessage]);
  }, [isAuthenticated]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        processVoiceInput(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error starting recording:', error);
      alert('Could not access microphone. Please check permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const processVoiceInput = async (audioBlob: Blob) => {
    try {
      setIsProcessing(true);
      setError(null);

      // Convert recorded blob to base64 string
      const blobToBase64 = (blob: Blob): Promise<string> => {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            try {
              const base64 = (reader.result as string).split(",")[1];
              resolve(base64);
            } catch (err) {
              reject(err);
            }
          };
          reader.onerror = (err) => reject(err);
          reader.readAsDataURL(blob);
        });
      };

      const base64Audio = await blobToBase64(audioBlob);

      // Construct the request body as JSON (NOT FormData)
      const requestBody = {
        audioData: base64Audio,
        language: "en",
        format: "wav",
      };

      const API_BASE_URL = "http://localhost:3001/api";

      const response = await fetch(`${API_BASE_URL}/chat/voice/input`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error("Voice input error response:", errorData);
        throw new Error(
          errorData.message ||
          "Network connection failed. Please check your internet connection and try again. If the problem persists, contact your network administrator."
        );
      }

      const data = await response.json();
      console.log("Voice input processed successfully:", data);

      // Update state or messages with server response
      if (data && data.responseText) {
        const newMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.responseText,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, newMessage]);
      }

    } catch (err: any) {
      console.error("Error processing voice input:", err);
      setError(
        err.message ||
        "Network connection failed. Please check your internet connection and try again. If the problem persists, contact your network administrator."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const processRecruitmentMessage = async (message: string) => {
    try {
      // Check if user is authenticated
      if (!isAuthenticated || !token) {
        alert('Please log in to use recruitment features');
        return;
      }

      const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';
      const response = await fetch(`${API_BASE_URL}/chat/recruitment/process`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          message,
          sessionId,
          candidateId: dummyCandidate.id,
          jobId: dummyJob.id,
          interviewType: 'pre-screening',
          isVoiceInput: false
        })
      });

      if (!response.ok) {
        if (response.status === 401) {
          alert('Authentication failed. Please log in again.');
          return;
        }
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      // Add assistant response
      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.textResponse,
        timestamp: new Date(),
        audioUrl: data.voiceResponse ? await generateVoiceResponse(data.voiceResponse) : undefined
      };
      setMessages(prev => [...prev, assistantMessage]);

      // Update analysis and phase
      if (data.analysis) {
        setAnalysis(data.analysis);
      }
      if (data.conversationPhase) {
        setConversationPhase(data.conversationPhase);
      }

    } catch (error) {
      console.error('Error processing recruitment message:', error);
      alert('Error processing message. Please try again.');
    }
  };

  const generateVoiceResponse = async (text: string): Promise<string> => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';
      const base = API_BASE_URL.replace(/\/+api\/?$/i, '');

      const tokenFromStore = token || localStorage.getItem('token');
      if (!tokenFromStore) {
        console.warn('No auth token available for TTS request');
        return '';
      }

      const response = await fetch(`${base}/api/chat/voice/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokenFromStore}`
        },
        body: JSON.stringify({ text, voice: 'alloy' })
      });

      if (!response.ok) {
        console.error('TTS generation HTTP error', response.status);
        try {
          const err = await response.json();
          console.error('TTS error response', err);
        } catch (_) { }
        return '';
      }

      const data = await response.json();
      return data.audioUrl;
    } catch (error) {
      console.error('Error generating voice response:', error);
      return '';
    }
  };

  const playAudio = (audioUrl: string) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }

    const audio = new Audio(audioUrl);
    audioRef.current = audio;

    audio.onplay = () => setIsPlaying(true);
    audio.onended = () => setIsPlaying(false);
    audio.onerror = () => {
      setIsPlaying(false);
      console.error('Error playing audio');
    };

    audio.play();
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMessage.trim()) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: currentMessage,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, userMessage]);
    setCurrentMessage('');

    await processRecruitmentMessage(currentMessage);
  };

  const downloadConversation = () => {
    const conversationData = {
      sessionId,
      candidate: dummyCandidate,
      job: dummyJob,
      messages: messages.map(msg => ({
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp
      })),
      analysis,
      conversationPhase
    };

    const blob = new Blob([JSON.stringify(conversationData, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `recruitment-session-${sessionId}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          AI Recruitment Assistant - Voice Testing
        </h1>
        <p className="text-gray-600">
          Test the voice interaction capabilities with dummy candidate data
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chat Interface */}
        <div className="lg:col-span-2">
          <Card className="h-[600px] flex flex-col">
            <div className="p-4 border-b border-gray-200">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">Interview Conversation</h3>
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-500">Phase: {conversationPhase}</span>
                  <Button size="sm" variant="secondary" onClick={downloadConversation}>
                    <Download className="h-4 w-4 mr-1" />
                    Export
                  </Button>
                </div>
              </div>

            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-lg p-3 ${
                      message.role === 'user'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 text-gray-900'
                    }`}
                  >
                    <div className="flex items-start space-x-2">
                      {message.role === 'assistant' ? (
                        <Bot className="h-4 w-4 mt-0.5 flex-shrink-0" />
                      ) : (
                        <User className="h-4 w-4 mt-0.5 flex-shrink-0" />
                      )}
                      <div className="flex-1">
                        <p className="text-sm">{message.content}</p>
                        {message.audioUrl && message.role === 'assistant' && (
                          <button
                            onClick={() => playAudio(message.audioUrl!)}
                            className="mt-2 text-xs opacity-75 hover:opacity-100"
                          >
                            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                            Play Audio
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-gray-200">
              <form onSubmit={handleTextSubmit} className="flex space-x-2">
                <input
                  type="text"
                  value={currentMessage}
                  onChange={(e) => setCurrentMessage(e.target.value)}
                  placeholder={isAuthenticated ? "Type your response..." : "Please log in to use this feature"}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  disabled={isProcessing || !isAuthenticated}
                />
                <Button type="submit" disabled={isProcessing || !currentMessage.trim() || !isAuthenticated}>
                  <Send className="h-4 w-4" />
                </Button>
              </form>

              <div className="flex justify-center mt-3">
                <Button
                  variant={isRecording ? "danger" : "primary"}
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={isProcessing || !isAuthenticated}
                  className="w-full"
                >
                  {isRecording ? (
                    <>
                      <MicOff className="h-4 w-4 mr-2" />
                      Stop Recording
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4 mr-2" />
                      Start Voice Recording
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Card>
        </div>

        {/* Analysis Panel */}
        <div className="space-y-6">
          {/* Candidate Info */}
          <Card>
            <h3 className="text-lg font-semibold mb-3">Test Candidate</h3>
            <div className="space-y-2 text-sm">
              <p><strong>Name:</strong> {dummyCandidate.firstName} {dummyCandidate.lastName}</p>
              <p><strong>Email:</strong> {dummyCandidate.email}</p>
              <p><strong>Experience:</strong> {dummyCandidate.experience} years</p>
              <p><strong>Skills:</strong> {dummyCandidate.skills.join(', ')}</p>
            </div>
          </Card>

          {/* Job Info */}
          <Card>
            <h3 className="text-lg font-semibold mb-3">Test Job</h3>
            <div className="space-y-2 text-sm">
              <p><strong>Title:</strong> {dummyJob.title}</p>
              <p><strong>Experience:</strong> {dummyJob.experienceMin}-{dummyJob.experienceMax} years</p>
              <p><strong>Required Skills:</strong> {dummyJob.skills.join(', ')}</p>
            </div>
          </Card>

          {/* Real-time Analysis */}
          {analysis && (
            <Card>
              <h3 className="text-lg font-semibold mb-3">Real-time Analysis</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span>Fit Score:</span>
                  <span className="font-semibold">{analysis.fitScore}/100</span>
                </div>
                <div className="flex justify-between">
                  <span>Communication:</span>
                  <span className="font-semibold">{analysis.communicationTone}</span>
                </div>
                <div className="flex justify-between">
                  <span>Experience Match:</span>
                  <span className="font-semibold">{analysis.experienceMatch}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Cultural Fit:</span>
                  <span className="font-semibold">{analysis.culturalFit}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Confidence:</span>
                  <span className="font-semibold">{analysis.confidenceLevel}%</span>
                </div>
                <div>
                  <span className="font-medium">Skills Detected:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {analysis.skillsDetected.map((skill, index) => (
                      <span key={index} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="font-medium">Recommendation:</span>
                  <p className="text-xs mt-1 text-gray-600">{analysis.recommendedAction}</p>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default VoiceRecruitmentTester;
