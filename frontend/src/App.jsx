
import { useState, useEffect, useRef } from "react";
import { jsPDF } from "jspdf";
import "./App.css";

const API_URL = "http://127.0.0.1:5000";

const suggestions = [
  "Tell me about Hyundai Creta",
  "Compare Hyundai Venue and Creta",
  "What are the latest Hyundai features?",
  "How often should I service my car?"
];

// ==========================================
// VEHICLE COMPARISON DATA
// ==========================================

const vehicles = {
  "Hyundai Creta": {
    image: "/images/creta.png",
    price: "₹10.79 lakh onwards",
    fuel: "Petrol / Diesel",
    transmission: "Manual / Automatic",
    engine: "1.5L Petrol / Diesel",
    body: "SUV",
    mileage: "Varies by engine and transmission",
    safety: "Check latest official safety rating",
    seating: "5 Seats",
    boot: "433 Litres",
    features: "Panoramic Sunroof, Touchscreen, Connected Features"
  },
  "Hyundai Venue": {
    image: "/images/venue.png",
    price: "₹7.90 lakh onwards",
    fuel: "Petrol / Diesel",
    transmission: "Manual / Automatic",
    engine: "1.2L Petrol / 1.5L Diesel",
    body: "Compact SUV",
    mileage: "Varies by transmission",
    safety: "Check latest official safety rating",
    seating: "5 Seats",
    boot: "350 Litres",
    features: "Sunroof, Touchscreen, Wireless Connectivity"
  },
  "Hyundai i20": {
    image: "/images/i20.png",
    price: "₹5.99 lakh onwards",
    fuel: "Petrol",
    transmission: "Manual / IVT",
    engine: "1.2L Petrol",
    body: "Hatchback",
    mileage: "Varies by transmission",
    safety: "Check latest official safety rating",
    seating: "5 Seats",
    boot: "311 Litres",
    features: "Touchscreen, Connected Features, Sunroof on select variants"
  },
  "Hyundai Verna": {
    image: "/images/verna.png",
    price: "₹10.69 lakh onwards",
    fuel: "Petrol",
    transmission: "Manual / DCT / IVT",
    engine: "1.5L Petrol",
    body: "Sedan",
    mileage: "Varies by transmission",
    safety: "Check latest official safety rating",
    seating: "5 Seats",
    boot: "528 Litres",
    features: "Ventilated Seats, Sunroof, ADAS on select variants"
  }
};

// ==========================================
// NORMALIZE MESSAGE FORMAT
// ==========================================

const normalizeMessage = (item) => ({
  ...item,
  role:
    item.role ||
    (item.sender === "user" ? "user" : "assistant"),
  content: item.content ?? item.message ?? "",
  message_id: item.message_id ?? item.id ?? null,
  feedback: item.feedback ?? item.rating ?? null
});

// ==========================================
// VEHICLE COMPARISON COMPONENT
// ==========================================

function VehicleComparison() {
  const [car1, setCar1] = useState("Hyundai Creta");
  const [car2, setCar2] = useState("Hyundai Venue");

  const firstCar = vehicles[car1];
  const secondCar = vehicles[car2];

  const features = [
    ["Price", "price"],
    ["Fuel Type", "fuel"],
    ["Transmission", "transmission"],
    ["Engine", "engine"],
    ["Body Type", "body"],
    ["Mileage", "mileage"],
    ["Safety Rating", "safety"],
    ["Seating Capacity", "seating"],
    ["Boot Space", "boot"],
    ["Key Features", "features"]
  ];

  return (
    <section className="comparison-section">
      <div className="comparison-heading">
        <span>HYUNDAI VEHICLES</span>
        <h2>Compare Your Cars</h2>
        <p>
          Choose two Hyundai vehicles to compare their specifications.
        </p>
      </div>

      <div className="car-selectors">
        <div>
          <label>Select First Car</label>
          <select
            value={car1}
            onChange={(e) => setCar1(e.target.value)}
          >
            {Object.keys(vehicles).map((car) => (
              <option key={car} value={car}>{car}</option>
            ))}
          </select>
        </div>

        <div className="vs-text">VS</div>

        <div>
          <label>Select Second Car</label>
          <select
            value={car2}
            onChange={(e) => setCar2(e.target.value)}
          >
            {Object.keys(vehicles).map((car) => (
              <option key={car} value={car}>{car}</option>
            ))}
          </select>
        </div>
      </div>

      {car1 === car2 ? (
        <p className="comparison-warning">
          Please select two different vehicles.
        </p>
      ) : (
        <>
          <div className="comparison-car-images">
            <div className="comparison-car-card">
              <img
                src={firstCar.image}
                alt={car1}
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
              <h3>{car1}</h3>
            </div>

            <div className="comparison-vs">VS</div>

            <div className="comparison-car-card">
              <img
                src={secondCar.image}
                alt={car2}
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
              <h3>{car2}</h3>
            </div>
          </div>

          <div className="comparison-table-wrapper">
            <table className="comparison-table">
              <thead>
                <tr>
                  <th>Specifications</th>
                  <th>{car1}</th>
                  <th>{car2}</th>
                </tr>
              </thead>

              <tbody>
                {features.map(([label, key]) => (
                  <tr key={key}>
                    <td>{label}</td>
                    <td>{firstCar[key]}</td>
                    <td>{secondCar[key]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

// ==========================================
// MAIN APP
// ==========================================

function App() {

  // AUTHENTICATION

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("hyundai-user")
      ) || null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(
    () => localStorage.getItem("hyundai-token") || ""
  );

  const [authMode, setAuthMode] = useState("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authReady, setAuthReady] = useState(false);

  // PROFILE MANAGEMENT

  const [profileEditing, setProfileEditing] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");

  // CHAT STATES

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState(null);
  const [voiceOutput, setVoiceOutput] = useState(true);
  const [copiedIndex, setCopiedIndex] = useState(null);

  const [feedbackSaving, setFeedbackSaving] = useState({});

  // CHAT SEARCH

  const [chatSearch, setChatSearch] = useState("");

  // THEME

  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("hyundai-theme") === "dark"
  );

  // DOCUMENT MANAGEMENT

  const [documents, setDocuments] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [documentLoading, setDocumentLoading] = useState(false);
  const [documentError, setDocumentError] = useState("");
  const [documentMessage, setDocumentMessage] = useState("");

  // DASHBOARD

  const [activeSection, setActiveSection] = useState("chat");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const recognitionRef = useRef(null);
  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);

  // ==========================================
  // AUTH HEADERS
  // ==========================================

  const getAuthHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${
      localStorage.getItem("hyundai-token")
    }`
  });

  // ==========================================
  // LOGOUT
  // ==========================================

  const logout = () => {
    localStorage.removeItem("hyundai-token");
    localStorage.removeItem("hyundai-user");

    setToken("");
    setUser(null);
    setChats([]);
    setMessages([]);
    setDocuments([]);
    setActiveChatId(null);
    setMessage("");
    setAuthReady(true);
    setAuthError("");

    setProfileEditing(false);
    setProfileError("");
    setProfileMessage("");

    window.speechSynthesis?.cancel();
    recognitionRef.current?.stop();
  };

  // ==========================================
  // EDIT PROFILE
  // ==========================================

  const startProfileEditing = () => {
    setProfileName(user?.name || "");
    setProfileEmail(user?.email || "");
    setProfileError("");
    setProfileMessage("");
    setProfileEditing(true);
  };

  const cancelProfileEditing = () => {
    setProfileEditing(false);
    setProfileError("");
    setProfileMessage("");
  };

  const updateProfile = async (e) => {
    e.preventDefault();

    if (!profileName.trim() || !profileEmail.trim()) {
      setProfileError("Name and email are required.");
      return;
    }

    if (
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(
        profileEmail.trim()
      )
    ) {
      setProfileError("Enter a valid email address.");
      return;
    }

    setProfileLoading(true);
    setProfileError("");
    setProfileMessage("");

    try {
      const response = await fetch(
        `${API_URL}/auth/profile`,
        {
          method: "PUT",
          headers: getAuthHeaders(),
          body: JSON.stringify({
            name: profileName.trim(),
            email: profileEmail.trim()
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.message ||
          "Unable to update profile."
        );
      }

      setUser(data.user);

      localStorage.setItem(
        "hyundai-user",
        JSON.stringify(data.user)
      );

      setProfileEditing(false);
      setProfileMessage("Profile updated successfully!");

    } catch (error) {
      setProfileError(error.message);
    } finally {
      setProfileLoading(false);
    }
  };

  // ==========================================
  // LOAD CHATS
  // ==========================================

  const loadChats = async () => {
    if (!localStorage.getItem("hyundai-token")) return;

    try {
      const response = await fetch(`${API_URL}/chats`, {
        headers: getAuthHeaders()
      });

      if (response.status === 401) {
        logout();
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to load chats");
      }

      const data = await response.json();

      setChats(
        Array.isArray(data) ? data : data.chats || []
      );

    } catch (error) {
      console.error("Load chats error:", error);
    }
  };

  // ==========================================
  // LOAD DOCUMENTS
  // ==========================================

  const loadDocuments = async () => {
    if (!localStorage.getItem("hyundai-token")) return;

    setDocumentLoading(true);
    setDocumentError("");

    try {
      const response = await fetch(`${API_URL}/documents`, {
        headers: getAuthHeaders()
      });

      if (response.status === 401) {
        logout();
        return;
      }

      if (!response.ok) {
        throw new Error("Unable to load documents.");
      }

      const data = await response.json();

      setDocuments(
        Array.isArray(data) ? data : data.documents || []
      );

    } catch (error) {
      setDocumentError(error.message);
    } finally {
      setDocumentLoading(false);
    }
  };

  // ==========================================
  // VERIFY TOKEN
  // ==========================================

  useEffect(() => {
    let cancelled = false;

    const verifyAuthentication = async () => {
      if (!token) {
        setUser(null);
        setChats([]);
        setMessages([]);
        setDocuments([]);
        setAuthReady(true);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          headers: getAuthHeaders()
        });

        if (!response.ok) {
          throw new Error("Session expired");
        }

        const data = await response.json();

        if (cancelled) return;

        setUser(data.user);

        // Store the actual user object.

        localStorage.setItem(
          "hyundai-user",
          JSON.stringify(data.user)
        );

        await loadChats();
        await loadDocuments();

      } catch (error) {
        if (cancelled) return;

        console.error(
          "Authentication verification:",
          error
        );

        localStorage.removeItem("hyundai-token");
        localStorage.removeItem("hyundai-user");

        setToken("");
        setUser(null);
        setChats([]);
        setMessages([]);
        setDocuments([]);

      } finally {
        if (!cancelled) {
          setAuthReady(true);
        }
      }
    };

    setAuthReady(false);
    verifyAuthentication();

    return () => {
      cancelled = true;
    };
  }, [token]);

  // ==========================================
  // SAVE THEME
  // ==========================================

  useEffect(() => {
    localStorage.setItem(
      "hyundai-theme",
      darkMode ? "dark" : "light"
    );

    document.documentElement.setAttribute(
      "data-theme",
      darkMode ? "dark" : "light"
    );
  }, [darkMode]);

  // ==========================================
  // AUTO SCROLL
  // ==========================================

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({
      behavior: "smooth"
    });
  }, [messages, loading]);

  // ==========================================
  // AUTHENTICATION
  // ==========================================

  const handleAuthentication = async (e) => {
    e.preventDefault();
    setAuthError("");

    if (!authEmail.trim() || !authPassword.trim()) {
      setAuthError(
        "Please enter your email and password."
      );
      return;
    }

    if (authMode === "register" && !authName.trim()) {
      setAuthError("Please enter your name.");
      return;
    }

    if (
      authMode === "register" &&
      authPassword.length < 8
    ) {
      setAuthError(
        "Password must contain at least 8 characters."
      );
      return;
    }

    setAuthLoading(true);

    try {
      const endpoint =
        authMode === "register"
          ? "/auth/register"
          : "/auth/login";

      const body =
        authMode === "register"
          ? {
              name: authName.trim(),
              email: authEmail.trim(),
              password: authPassword
            }
          : {
              email: authEmail.trim(),
              password: authPassword
            };

      const response = await fetch(
        `${API_URL}${endpoint}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(body)
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.message ||
          "Authentication failed."
        );
      }

      const receivedToken =
        data.token || data.access_token;

      if (!receivedToken) {
        throw new Error(
          "Authentication token was not returned."
        );
      }

      const receivedUser =
        data.user || {
          name: authName || data.name || authEmail,
          email: authEmail
        };

      localStorage.setItem(
        "hyundai-token",
        receivedToken
      );

      localStorage.setItem(
        "hyundai-user",
        JSON.stringify(receivedUser)
      );

      setUser(receivedUser);
      setToken(receivedToken);
      setAuthPassword("");
      setAuthName("");
      setAuthError("");
      setActiveSection("chat");

    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  };

  // ==========================================
  // OPEN CHAT
  // ==========================================

  const openChat = async (chatId) => {
    setActiveChatId(chatId);
    setMessages([]);
    setLoading(false);
    setActiveSection("chat");
    setFeedbackSaving({});

    try {
      const response = await fetch(
        `${API_URL}/chats/${chatId}/messages`,
        {
          headers: getAuthHeaders()
        }
      );

      if (!response.ok) {
        throw new Error(
          "Unable to load conversation."
        );
      }

      const data = await response.json();

      const chatMessages = Array.isArray(data)
        ? data
        : data.messages || [];

      setMessages(
        chatMessages.map(normalizeMessage)
      );

    } catch (error) {
      console.error("Open chat error:", error);
      alert(error.message);
    }
  };

  // ==========================================
  // NEW CHAT
  // ==========================================

  const createNewChat = () => {
    setActiveChatId(null);
    setMessages([]);
    setMessage("");
    setActiveSection("chat");
    setFeedbackSaving({});
    stopSpeaking();
  };

  // ==========================================
  // DELETE CHAT
  // ==========================================

  const deleteChat = async (chatId) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this chat?"
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/chats/${chatId}`,
        {
          method: "DELETE",
          headers: getAuthHeaders()
        }
      );

      if (!response.ok) {
        throw new Error("Unable to delete chat.");
      }

      setChats((previous) =>
        previous.filter(
          (chat) =>
            String(chat.id ?? chat.chat_id) !==
            String(chatId)
        )
      );

      if (
        String(activeChatId) === String(chatId)
      ) {
        createNewChat();
      }

    } catch (error) {
      alert(error.message);
    }
  };

  // ==========================================
  // SEND MESSAGE
  // ==========================================

  const sendMessage = async (customMessage) => {
    const text = (customMessage || message).trim();

    if (!text || loading) return;

    setMessage("");
    setLoading(true);

    const userMessage = {
      role: "user",
      content: text
    };

    setMessages((previous) => [
      ...previous,
      userMessage
    ]);

    try {
      const response = await fetch(
        `${API_URL}/chat`,
        {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({
            message: text,
            chat_id: activeChatId
          })
        }
      );

      if (response.status === 401) {
        logout();

        throw new Error(
          "Your session expired. Please log in again."
        );
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.message ||
          "AI response failed."
        );
      }

      const assistantMessage = {
        role: "assistant",
        content: data.response,
        message_id: data.message_id ?? data.id ?? null,
        feedback: null
      };

      setMessages((previous) => [
        ...previous,
        assistantMessage
      ]);

      if (data.chat_id) {
        setActiveChatId(data.chat_id);
      }

      await loadChats();

      if (voiceOutput && data.response) {
        speakText(
          data.response,
          messages.length + 1
        );
      }

    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: `Error: ${error.message}`
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // CHAT SEARCH
  // ==========================================

  const filteredChats = chats.filter((chat) => {
    const title =
      chat.title || chat.name || "New Chat";

    return title
      .toLowerCase()
      .includes(chatSearch.toLowerCase());
  });

  // ==========================================
  // COPY MESSAGE
  // ==========================================

  const copyMessage = async (content, index) => {
    try {
      await navigator.clipboard.writeText(content);

      setCopiedIndex(index);

      setTimeout(() => {
        setCopiedIndex(null);
      }, 1800);

    } catch {
      alert("Unable to copy text.");
    }
  };

  // ==========================================
  // CUSTOMER FEEDBACK
  // ==========================================

  const submitFeedback = async (
    messageId,
    rating
  ) => {
    if (!messageId) {
      alert(
        "Message ID is missing. Please send a new question."
      );
      return;
    }

    if (!["like", "dislike"].includes(rating)) {
      alert("Invalid feedback rating.");
      return;
    }

    const id = Number(messageId);

    if (!Number.isInteger(id) || id <= 0) {
      alert("Invalid assistant message ID.");
      return;
    }

    if (feedbackSaving[id]) return;

    setFeedbackSaving((previous) => ({
      ...previous,
      [id]: true
    }));

    try {
      const response = await fetch(
        `${API_URL}/feedback`,
        {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({
            message_id: id,
            rating: rating
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.message ||
          "Unable to save feedback."
        );
      }

      setMessages((previousMessages) =>
        previousMessages.map((item) =>
          Number(item.message_id) === id
            ? {
                ...item,
                feedback: data.rating || rating
              }
            : item
        )
      );

      console.log(
        "Feedback saved successfully:",
        data
      );

    } catch (error) {
      console.error(
        "Feedback error:",
        error
      );

      alert(error.message);

    } finally {
      setFeedbackSaving((previous) => ({
        ...previous,
        [id]: false
      }));
    }
  };

  // ==========================================
  // VOICE OUTPUT
  // ==========================================

  const speakText = (text, index) => {
    if (!("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const utterance =
      new SpeechSynthesisUtterance(text);

    utterance.lang = "en-IN";
    utterance.rate = 1;

    utterance.onstart = () =>
      setSpeakingIndex(index);

    utterance.onend = () =>
      setSpeakingIndex(null);

    utterance.onerror = () =>
      setSpeakingIndex(null);

    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel();
    setSpeakingIndex(null);
  };

  // ==========================================
  // VOICE INPUT
  // ==========================================

  const startListening = () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert(
        "Voice input is not supported in this browser."
      );
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onstart = () =>
      setListening(true);

    recognition.onresult = (event) => {
      const transcript =
        event.results[0][0].transcript;

      setMessage((previous) =>
        previous
          ? `${previous} ${transcript}`
          : transcript
      );
    };

    recognition.onerror = () =>
      setListening(false);

    recognition.onend = () =>
      setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
  };

  // ==========================================
  // EXPORT CHAT PDF
  // ==========================================

  const downloadChatPDF = () => {
    if (!messages.length) {
      alert("There are no messages to export.");
      return;
    }

    const pdf = new jsPDF();

    let y = 20;

    pdf.setFontSize(18);
    pdf.text("Hyundai AI Assistant", 15, y);

    y += 12;

    pdf.setFontSize(10);

    pdf.text(
      `User: ${
        user?.name || user?.email || "User"
      }`,
      15,
      y
    );

    y += 12;

    messages.forEach((item) => {
      const role =
        item.role === "user"
          ? "You"
          : "Hyundai AI Assistant";

      const content =
        item.content || item.message || "";

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(11);

      const roleLines =
        pdf.splitTextToSize(role, 180);

      if (
        y + roleLines.length * 6 > 275
      ) {
        pdf.addPage();
        y = 20;
      }

      pdf.text(roleLines, 15, y);

      y += roleLines.length * 6;

      pdf.setFont("helvetica", "normal");

      const lines =
        pdf.splitTextToSize(content, 180);

      lines.forEach((line) => {
        if (y > 280) {
          pdf.addPage();
          y = 20;
        }

        pdf.text(line, 15, y);
        y += 6;
      });

      y += 6;
    });

    pdf.save("Hyundai_AI_Chat.pdf");
  };

  // ==========================================
  // DOCUMENT UPLOAD
  // ==========================================

  const handleDocumentUpload = async (e) => {
    e.preventDefault();

    if (!selectedFile) {
      setDocumentError("Please select a PDF file.");
      return;
    }

    if (
      selectedFile.type !== "application/pdf" &&
      !selectedFile.name.toLowerCase().endsWith(".pdf")
    ) {
      setDocumentError(
        "Only PDF documents are allowed."
      );
      return;
    }

    if (
      selectedFile.size > 10 * 1024 * 1024
    ) {
      setDocumentError(
        "Maximum PDF file size is 10 MB."
      );
      return;
    }

    setDocumentLoading(true);
    setDocumentError("");
    setDocumentMessage("");

    try {
      const formData = new FormData();

      formData.append("file", selectedFile);

      const response = await fetch(
        `${API_URL}/documents`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${
              localStorage.getItem("hyundai-token")
            }`
          },
          body: formData
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.message ||
          "Upload failed."
        );
      }

      setDocumentMessage(
        "Document uploaded successfully!"
      );

      setSelectedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      await loadDocuments();

    } catch (error) {
      setDocumentError(error.message);
    } finally {
      setDocumentLoading(false);
    }
  };

  // ==========================================
  // VIEW / DOWNLOAD DOCUMENT
  // ==========================================

  const openDocument = async (
    doc,
    download = false
  ) => {
    const id = doc.id ?? doc.document_id;

    if (id == null) {
      alert("Document ID is missing.");
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/documents/${id}/download`,
        {
          headers: getAuthHeaders()
        }
      );

      if (!response.ok) {
        throw new Error(
          "Unable to open document."
        );
      }

      const blob = await response.blob();

      const url = URL.createObjectURL(blob);

      if (download) {
        const link =
          document.createElement("a");

        link.href = url;

        link.download =
          doc.filename ||
          doc.file_name ||
          "document.pdf";

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(
          () => URL.revokeObjectURL(url),
          1000
        );

      } else {
        const newWindow = window.open(
          url,
          "_blank",
          "noopener,noreferrer"
        );

        if (!newWindow) {
          alert(
            "Please allow pop-ups to view the document."
          );
        }

        setTimeout(
          () => URL.revokeObjectURL(url),
          60000
        );
      }

    } catch (error) {
      alert(error.message);
    }
  };

  // ==========================================
  // DELETE DOCUMENT
  // ==========================================

  const deleteDocument = async (doc) => {
    const id = doc.id ?? doc.document_id;

    if (id == null) {
      alert("Document ID is missing.");
      return;
    }

    if (
      !window.confirm(
        "Are you sure you want to delete this document?"
      )
    ) {
      return;
    }

    setDocumentLoading(true);
    setDocumentError("");

    try {
      const response = await fetch(
        `${API_URL}/documents/${id}`,
        {
          method: "DELETE",
          headers: getAuthHeaders()
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
          "Unable to delete document."
        );
      }

      setDocumentMessage(
        "Document deleted successfully!"
      );

      await loadDocuments();

    } catch (error) {
      setDocumentError(error.message);
    } finally {
      setDocumentLoading(false);
    }
  };

  // ==========================================
  // AUTHENTICATION SCREEN
  // ==========================================

  if (!authReady) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <h2>Hyundai AI Assistant</h2>
          <p>Verifying your session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div
        className={`auth-container ${
          darkMode ? "dark-mode" : ""
        }`}
      >
        <div className="auth-card">

          <div className="auth-logo">
            <h1>HYUNDAI</h1>
            <p>AI AUTOMOTIVE ASSISTANT</p>
          </div>

          <h2>
            {authMode === "login"
              ? "Welcome Back"
              : "Create Account"}
          </h2>

          <p className="auth-subtitle">
            {authMode === "login"
              ? "Login to continue to your assistant."
              : "Register to get started."}
          </p>

          <form onSubmit={handleAuthentication}>

            {authMode === "register" && (
              <div className="form-group">
                <label>Full Name</label>

                <input
                  type="text"
                  placeholder="Enter your name"
                  value={authName}
                  onChange={(e) =>
                    setAuthName(e.target.value)
                  }
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label>Email Address</label>

              <input
                type="email"
                placeholder="Enter your email"
                value={authEmail}
                onChange={(e) =>
                  setAuthEmail(e.target.value)
                }
                required
              />
            </div>

            <div className="form-group">
              <label>Password</label>

              <input
                type="password"
                placeholder="Enter your password"
                value={authPassword}
                onChange={(e) =>
                  setAuthPassword(e.target.value)
                }
                minLength={
                  authMode === "register" ? 8 : undefined
                }
                required
              />
            </div>

            {authError && (
              <p className="error-message">
                {authError}
              </p>
            )}

            <button
              className="auth-submit"
              type="submit"
              disabled={authLoading}
            >
              {authLoading
                ? "Please wait..."
                : authMode === "login"
                  ? "Login"
                  : "Register"}
            </button>

          </form>

          <p className="auth-switch">
            {authMode === "login"
              ? "Don't have an account?"
              : "Already have an account?"}

            <button
              type="button"
              onClick={() => {
                setAuthMode(
                  authMode === "login"
                    ? "register"
                    : "login"
                );

                setAuthError("");
              }}
            >
              {authMode === "login"
                ? "Register"
                : "Login"}
            </button>
          </p>

          <button
            className="theme-toggle auth-theme-toggle"
            onClick={() => setDarkMode(!darkMode)}
          >
            {darkMode
              ? "☀ Light Mode"
              : "🌙 Dark Mode"}
          </button>

        </div>
      </div>
    );
  }

  // ==========================================
  // MAIN DASHBOARD
  // ==========================================

  return (
    <div
      className={`app-container ${
        darkMode ? "dark-mode" : ""
      }`}
    >

      {/* SIDEBAR */}

      <aside
        className={`sidebar ${
          sidebarOpen ? "" : "sidebar-closed"
        }`}
      >

        <div className="sidebar-header">
          <h2>HYUNDAI</h2>
          <p>AI ASSISTANT</p>
        </div>

        <button
          className="new-chat-button"
          onClick={createNewChat}
        >
          + New Chat
        </button>

        <div className="sidebar-navigation">

          <button
            className={
              activeSection === "chat" ? "active" : ""
            }
            onClick={() => setActiveSection("chat")}
          >
            💬 AI Chat
          </button>

          <button
            className={
              activeSection === "documents" ? "active" : ""
            }
            onClick={() => {
              setActiveSection("documents");
              loadDocuments();
            }}
          >
            📁 Documents
          </button>

          <button
            className={
              activeSection === "comparison" ? "active" : ""
            }
            onClick={() => setActiveSection("comparison")}
          >
            🚗 Compare Vehicles
          </button>

        </div>

        {/* CHAT HISTORY */}

        <div className="chat-history-section">

          <h3>Chat History</h3>

          <input
            type="text"
            className="chat-search-input"
            placeholder="Search chats..."
            value={chatSearch}
            onChange={(e) =>
              setChatSearch(e.target.value)
            }
          />

          <div className="chat-history-list">

            {filteredChats.map((chat) => {
              const id = chat.id ?? chat.chat_id;

              return (
                <div
                  className={`chat-history-item ${
                    String(activeChatId) === String(id)
                      ? "selected"
                      : ""
                  }`}
                  key={id}
                >

                  <button
                    className="chat-title-button"
                    onClick={() => openChat(id)}
                  >
                    {chat.title || chat.name || "New Chat"}
                  </button>

                  <button
                    className="delete-chat-button"
                    onClick={() => deleteChat(id)}
                    title="Delete chat"
                  >
                    ×
                  </button>

                </div>
              );
            })}

            {filteredChats.length === 0 && (
              <p className="empty-history">
                No chats found.
              </p>
            )}

          </div>
        </div>

        {/* USER PROFILE */}

        <div className="sidebar-user">

          {!profileEditing ? (
            <>
              <p>{user.name || user.email}</p>
              <small>{user.email}</small>

              <button onClick={startProfileEditing}>
                ✏️ Edit Profile
              </button>

              <button onClick={logout}>
                Logout
              </button>

              {profileMessage && (
                <p className="success-message">
                  {profileMessage}
                </p>
              )}
            </>
          ) : (
            <form onSubmit={updateProfile}>

              <h3>Edit Profile</h3>

              <div className="form-group">
                <label>Full Name</label>

                <input
                  type="text"
                  value={profileName}
                  onChange={(e) =>
                    setProfileName(e.target.value)
                  }
                  required
                />
              </div>

              <div className="form-group">
                <label>Email Address</label>

                <input
                  type="email"
                  value={profileEmail}
                  onChange={(e) =>
                    setProfileEmail(e.target.value)
                  }
                  required
                />
              </div>

              {profileError && (
                <p className="error-message">
                  {profileError}
                </p>
              )}

              <button
                type="submit"
                disabled={profileLoading}
              >
                {profileLoading
                  ? "Saving..."
                  : "Save Changes"}
              </button>

              <button
                type="button"
                onClick={cancelProfileEditing}
                disabled={profileLoading}
              >
                Cancel
              </button>

            </form>
          )}

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="main-content">

        {/* HEADER */}

        <header className="top-header">

          <button
            className="sidebar-toggle"
            onClick={() =>
              setSidebarOpen(!sidebarOpen)
            }
          >
            ☰
          </button>

          <div>
            <h2>Hyundai AI Assistant</h2>
            <p>Your Personal Automotive Consultant</p>
          </div>

          <div className="header-actions">

            <button
              onClick={() =>
                setVoiceOutput(!voiceOutput)
              }
              title="Toggle voice output"
            >
              {voiceOutput
                ? "🔊 Voice On"
                : "🔇 Voice Off"}
            </button>

            <button
              onClick={downloadChatPDF}
              title="Download conversation PDF"
            >
              📄 Export PDF
            </button>

            <button
              onClick={() => setDarkMode(!darkMode)}
              title="Toggle theme"
            >
              {darkMode ? "☀️" : "🌙"}
            </button>

          </div>

        </header>

        {/* =====================================
            AI CHAT
        ===================================== */}

        {activeSection === "chat" && (
          <section className="chat-section">

            <div className="chat-messages">

              {messages.length === 0 && (
                <div className="welcome-section">

                  <h1>
                    Welcome to Hyundai AI Assistant 🚗
                  </h1>

                  <p>
                    Ask anything about Hyundai vehicles,
                    features, specifications and maintenance.
                  </p>

                  <div className="suggestion-container">
                    {suggestions.map((item) => (
                      <button
                        key={item}
                        onClick={() => sendMessage(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>

                </div>
              )}

              {messages.map((item, index) => {
                const content =
                  item.content || item.message || "";

                const isUser =
                  item.role === "user";

                const messageId =
                  item.message_id;

                const isSaving =
                  messageId
                    ? !!feedbackSaving[Number(messageId)]
                    : false;

                return (
                  <div
                    className={`message-row ${
                      isUser
                        ? "user-message"
                        : "bot-message"
                    }`}
                    key={`${
                      messageId || index
                    }-${index}`}
                  >

                    <div className="message-avatar">
                      {isUser ? "👤" : "🚗"}
                    </div>

                    <div className="message-content">

                      <div className="message-author">
                        {isUser
                          ? "You"
                          : "Hyundai AI Assistant"}
                      </div>

                      <div className="message-bubble">
                        {content}
                      </div>

                      {!isUser && (
                        <div className="message-actions">

                          {/* COPY */}

                          <button
                            onClick={() =>
                              copyMessage(content, index)
                            }
                          >
                            {copiedIndex === index
                              ? "✓ Copied"
                              : "📋 Copy"}
                          </button>

                          {/* VOICE */}

                          <button
                            onClick={() =>
                              speakingIndex === index
                                ? stopSpeaking()
                                : speakText(content, index)
                            }
                          >
                            {speakingIndex === index
                              ? "⏹ Stop"
                              : "🔊 Listen"}
                          </button>

                          {/* CUSTOMER FEEDBACK */}

                          {messageId && (
                            <div className="feedback-buttons">

                              <button
                                type="button"
                                disabled={isSaving}
                                className={
                                  item.feedback === "like"
                                    ? "feedback-active"
                                    : ""
                                }
                                onClick={() =>
                                  submitFeedback(
                                    messageId,
                                    "like"
                                  )
                                }
                                title="Helpful response"
                                aria-label="Like response"
                              >
                                👍
                                {item.feedback === "like"
                                  ? " Liked"
                                  : ""}
                              </button>

                              <button
                                type="button"
                                disabled={isSaving}
                                className={
                                  item.feedback === "dislike"
                                    ? "feedback-active"
                                    : ""
                                }
                                onClick={() =>
                                  submitFeedback(
                                    messageId,
                                    "dislike"
                                  )
                                }
                                title="Not helpful"
                                aria-label="Dislike response"
                              >
                                👎
                                {item.feedback === "dislike"
                                  ? " Disliked"
                                  : ""}
                              </button>

                              {isSaving && (
                                <span className="feedback-saving">
                                  Saving...
                                </span>
                              )}

                            </div>
                          )}

                        </div>
                      )}

                    </div>
                  </div>
                );
              })}

              {loading && (
                <div className="typing-indicator">
                  Hyundai AI is typing...
                </div>
              )}

              <div ref={chatEndRef} />

            </div>

            {/* MESSAGE INPUT */}

            <div className="chat-input-container">

              <textarea
                value={message}
                onChange={(e) =>
                  setMessage(e.target.value)
                }
                placeholder="Ask something about Hyundai..."
                rows="2"
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey
                  ) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
              />

              <div className="chat-input-actions">

                <button
                  onClick={startListening}
                  className={
                    listening
                      ? "listening-button"
                      : ""
                  }
                  title="Voice input"
                >
                  {listening
                    ? "🎙 Listening..."
                    : "🎤"}
                </button>

                <button
                  onClick={() => sendMessage()}
                  disabled={!message.trim() || loading}
                >
                  {loading
                    ? "Sending..."
                    : "Send ➤"}
                </button>

              </div>

            </div>

          </section>
        )}

        {/* =====================================
            DOCUMENT MANAGEMENT
        ===================================== */}

        {activeSection === "documents" && (
          <section className="documents-section">

            <div className="section-heading">
              <span>DOCUMENT LIBRARY</span>
              <h1>Document Management</h1>
              <p>
                Upload and manage Hyundai vehicle PDF documents.
              </p>
            </div>

            {/* UPLOAD */}

            <div className="document-upload-card">

              <h3>📤 Upload New Document</h3>

              <p>
                Select a PDF document containing vehicle
                information, specifications or manuals.
              </p>

              <form onSubmit={handleDocumentUpload}>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) =>
                    setSelectedFile(
                      e.target.files?.[0] || null
                    )
                  }
                />

                {selectedFile && (
                  <p className="selected-file">
                    Selected: {selectedFile.name}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={
                    !selectedFile || documentLoading
                  }
                >
                  {documentLoading
                    ? "Please wait..."
                    : "Upload PDF"}
                </button>

              </form>

              {documentError && (
                <p className="error-message">
                  {documentError}
                </p>
              )}

              {documentMessage && (
                <p className="success-message">
                  {documentMessage}
                </p>
              )}

            </div>

            {/* DOCUMENT LIST */}

            <div className="document-list-section">

              <div className="document-list-heading">
                <h2>Uploaded Documents</h2>

                <button onClick={loadDocuments}>
                  ↻ Refresh
                </button>
              </div>

              {documentLoading && (
                <p>Loading documents...</p>
              )}

              {!documentLoading &&
                documents.length === 0 && (
                  <div className="empty-documents">
                    <span>📂</span>
                    <h3>No Documents Uploaded</h3>
                    <p>
                      Upload your first Hyundai PDF document.
                    </p>
                  </div>
                )}

              <div className="document-grid">

                {documents.map((doc) => {
                  const id =
                    doc.id ?? doc.document_id;

                  const filename =
                    doc.filename ||
                    doc.file_name ||
                    doc.name ||
                    "PDF Document";

                  return (
                    <div
                      className="document-card"
                      key={id}
                    >

                      <div className="document-icon">
                        📕
                      </div>

                      <div className="document-details">

                        <h3>{filename}</h3>

                        <p>
                          {doc.upload_date || doc.created_at
                            ? `Uploaded: ${
                                doc.upload_date ||
                                doc.created_at
                              }`
                            : "PDF Document"}
                        </p>

                        {doc.file_size && (
                          <small>
                            {doc.file_size}
                          </small>
                        )}

                        {doc.status && (
                          <small>
                            Status: {doc.status}
                          </small>
                        )}

                      </div>

                      <div className="document-actions">

                        <button
                          onClick={() =>
                            openDocument(doc, false)
                          }
                        >
                          👁 View
                        </button>

                        <button
                          onClick={() =>
                            openDocument(doc, true)
                          }
                        >
                          ⬇ Download
                        </button>

                        <button
                          className="document-delete-button"
                          onClick={() =>
                            deleteDocument(doc)
                          }
                        >
                          🗑 Delete
                        </button>

                      </div>

                    </div>
                  );
                })}

              </div>

            </div>

          </section>
        )}

        {/* =====================================
            VEHICLE COMPARISON
        ===================================== */}

        {activeSection === "comparison" && (
          <VehicleComparison />
        )}

      </main>

    </div>
  );
}

export default App;
