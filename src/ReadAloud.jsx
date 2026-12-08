import { useEffect, useState } from 'react'

export default function ReadAloud({ text, language, rate }) {
  const speech = window.speechSynthesis
  const [voices, setVoices] = useState([])
  const [speaking, setSpeaking] = useState(false)

  useEffect(() => {
    if (!speech) return
    const updateVoices = () => setVoices(speech.getVoices().filter((voice) => voice.localService))
    updateVoices()
    speech.addEventListener('voiceschanged', updateVoices)
    return () => {
      speech.removeEventListener('voiceschanged', updateVoices)
      speech.cancel()
    }
  }, [speech])

  const voice = voices.find((item) => item.lang.toLowerCase().split('-')[0] === language.toLowerCase().split('-')[0])

  function read() {
    if (speaking) {
      speech.cancel()
      setSpeaking(false)
      return
    }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = voice.lang
    utterance.rate = rate
    utterance.onend = utterance.onerror = () => setSpeaking(false)
    setSpeaking(true)
    speech.speak(utterance)
  }

  return (
    <div className="read-aloud">
      <button className="text-button" disabled={!voice} onClick={read}>{speaking ? 'Stop reading aloud' : 'Read this section aloud'}</button>
      {!voice && <span>No on-device voice available for this language.</span>}
    </div>
  )
}
