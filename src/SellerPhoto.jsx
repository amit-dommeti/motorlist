import { useState } from 'react'
import { Camera, CarFront, ChevronLeft, ChevronRight } from 'lucide-react'
import { name } from './market.js'
import './seller-photo.css'

// A failed seller image can only fall back to another image from the same VIN.
export default function SellerPhoto({ car, gallery = false, thumbnail = false, card = false }) {
  const [failed, setFailed] = useState([])
  const [index, setIndex] = useState(0)
  const photos = (car.photos || []).filter(url => !failed.includes(url))
  if (!photos.length) return <span className="seller-photo-missing" role="img" aria-label="Photo unavailable">
    <CarFront aria-hidden="true" strokeWidth={1.3} />
    {!thumbnail && 'Photo unavailable'}
  </span>

  const current = index % photos.length
  const url = photos[current]
  const slide = step => event => {
    event.stopPropagation()
    setIndex((current + photos.length + step) % photos.length)
  }
  return <>
    <img key={url} className="seller-photo" src={url} referrerPolicy="no-referrer"
      alt={thumbnail ? '' : name(car) + ' · seller photo ' + (current + 1)}
      loading={gallery ? 'eager' : 'lazy'} decoding="async"
      onError={() => setFailed(previous => [...previous, url])} />
    {(gallery || card) && photos.length > 1 && <>
      <button className="slide left" aria-label="Previous photo" onClick={slide(-1)}>
        <ChevronLeft />
      </button>
      <button className="slide right" aria-label="Next photo" onClick={slide(1)}>
        <ChevronRight />
      </button>
      <span className="photos" aria-live="polite"><Camera />{current + 1} / {photos.length}</span>
    </>}
  </>
}
