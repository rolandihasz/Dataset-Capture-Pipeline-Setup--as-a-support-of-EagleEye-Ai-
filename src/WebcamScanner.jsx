import React, { useEffect, useRef, useState } from 'react';

const WebcamScanner = () => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let currentStream;
    
    const startWebcam = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: true
        });
        currentStream = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Error accessing webcam: ", err);
        setHasError(true);
      }
    };

    startWebcam();

    return () => {
      if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  return (
    <div className="webcam-container">
      <div className="window-header">
        <span className="window-title">Round Scanner</span>
      </div>
      <div className="webcam-content">
        {hasError ? (
          <div className="webcam-error">Unable to access camera</div>
        ) : (
          <video 
            ref={videoRef} 
            autoPlay 
            playsInline 
            className="webcam-video"
            // Rotated 180 degrees as requested by the user
            style={{ transform: 'rotate(180deg)' }}
          />
        )}
        {/* Hidden canvas for Phase 3 snapshots */}
        <canvas ref={canvasRef} style={{ display: 'none' }} />
      </div>
    </div>
  );
};

export default WebcamScanner;
