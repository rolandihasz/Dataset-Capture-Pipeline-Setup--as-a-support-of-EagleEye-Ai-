import React, { useState, useEffect, useRef } from 'react';

const Timer = () => {
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [laps, setLaps] = useState([]);
  const [previousRoundDuration, setPreviousRoundDuration] = useState(0);
  const [currentRound, setCurrentRound] = useState(1);
  const [ocrRound, setOcrRound] = useState('---');

  const timerRef = useRef(null);
  const startTimeRef = useRef(0);

  useEffect(() => {
    if (isRunning) {
      startTimeRef.current = Date.now() - elapsedTime;
      timerRef.current = setInterval(() => {
        setElapsedTime(Date.now() - startTimeRef.current);
      }, 10);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isRunning, elapsedTime]);

  // Handle SSE for automated round changes
  useEffect(() => {
    const eventSource = new EventSource('http://localhost:3001/events');

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'ROUND_CHANGED') {
          console.log("Automated round change detected!", data.round);
          // Trigger lap if running
          // We must use a ref or functional state update to access the latest state in the event listener
          handleLapResetRef.current();
        } else if (data.type === 'OCR_UPDATE') {
          setOcrRound(data.parsed);
        }
      } catch (err) {
        console.error("Error parsing SSE data", err);
      }
    };

    return () => eventSource.close();
  }, []);

  const handleLapResetRef = useRef();

  // Keep ref updated with latest handleLapReset function
  useEffect(() => {
    handleLapResetRef.current = handleLapReset;
  });

  const handleStartStop = () => {
    setIsRunning(!isRunning);
  };

  const handleLapReset = () => {
    if (isRunning) {
      const prevLapTotal = laps.length > 0 ? laps[laps.length - 1] : 0;
      const splitTime = elapsedTime - prevLapTotal;

      setPreviousRoundDuration(splitTime);
      setLaps([...laps, elapsedTime]);
      setCurrentRound(prev => prev + 1);

      // Here we would also call our local backend to save the CSV
      logToCSV(currentRound + 1, splitTime);

    } else {
      setElapsedTime(0);
      setLaps([]);
      setPreviousRoundDuration(0);
      setCurrentRound(1);
    }
  };

  const logToCSV = async (round, durationMs) => {
    try {
      await fetch('http://localhost:3001/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          round,
          durationMs,
          timestamp: new Date().toISOString()
        })
      });
    } catch (err) {
      console.log('Backend not connected yet. Data not saved.');
    }
  };

  const formatTime = (timeInMs) => {
    const totalSeconds = Math.floor(timeInMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const milliseconds = Math.floor((timeInMs % 1000) / 10);

    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(milliseconds).padStart(2, '0')}`;
  };

  const currentRoundTime = elapsedTime - (laps.length > 0 ? laps[laps.length - 1] : 0);

  return (
    <div className="timer-container">
      <div className="timer-window">
        <div className="window-header">
          <span className="window-title">Round Timer - Round {currentRound}</span>
          <div className="window-controls">
            <div className="control-dot close"></div>
            <div className="control-dot minimize"></div>
            <div className="control-dot maximize"></div>
          </div>
        </div>
        <div className="timer-content">

          <div className="dual-timers">
            <div className="timer-box">
              <div className="timer-label">Current Round</div>
              <div className="time-display">{formatTime(currentRoundTime)}</div>
            </div>

            <div className="timer-box">
              <div className="timer-label">Previous Round</div>
              <div className="time-display static">{formatTime(previousRoundDuration)}</div>
            </div>

            <div className="timer-box">
              <div className="timer-label">Camera (OCR)</div>
              <div className="time-display static" style={{ fontSize: '4.5rem' }}>{ocrRound}</div>
            </div>
          </div>

          <div className="controls">
            <button className={`btn ${isRunning ? 'btn-stop' : 'btn-start'}`} onClick={handleStartStop}>
              {isRunning ? 'Stop' : 'Start'}
            </button>
            <button className="btn btn-lap-reset" onClick={handleLapReset}>
              {isRunning ? 'Lap' : 'Reset'}
            </button>
          </div>

          <div className="laps-list">
            {laps.length === 0 ? (
              <div className="no-laps">No laps yet</div>
            ) : (
              laps.map((lap, index) => {
                const prevLap = index === 0 ? 0 : laps[index - 1];
                const split = lap - prevLap;
                return (
                  <div key={index} className="lap-item">
                    <span className="lap-number">Lap {index + 1}</span>
                    <span className="lap-split">+{formatTime(split)}</span>
                    <span className="lap-time">{formatTime(lap)}</span>
                  </div>
                );
              }).reverse()
            )}
          </div>

        </div>
      </div>
    </div>
  );
};

export default Timer;
