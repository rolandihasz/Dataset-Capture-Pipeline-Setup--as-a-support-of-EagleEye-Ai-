import React from 'react';
import Timer from './Timer';
import WebcamScanner from './WebcamScanner';
import './index.css';

function App() {
  return (
    <div className="app-background">
      <Timer />
      <WebcamScanner />
    </div>
  );
}

export default App;
