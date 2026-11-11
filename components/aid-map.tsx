'use client'

import { useEffect, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Loader2, MapPin, Phone, Clock, AlertCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { TranslatedText } from '@/components/translated-text'

export interface AidLocation {
  id: string
  name: string
  type: 'hospital' | 'shelter' | 'water' | 'food' | 'clinic' | 'community'
  latitude: number
  longitude: number
  address: string
  phone?: string
  hours?: string
  services: string[]
  verified: boolean
  distance?: number
}

interface AidMapProps {
  locations?: AidLocation[]
  onLocationSelect?: (location: AidLocation) => void
}

export function AidMap({ locations = [], onLocationSelect }: AidMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const map = useRef<mapboxgl.Map | null>(null)
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null)
  const [loading, setLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedLocation, setSelectedLocation] = useState<AidLocation | null>(null)
  const t = useTranslations('maps')

  // Initialize Mapbox
  useEffect(() => {
    if (!mapContainer.current) return

    // Note: You need to set NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN in your environment
    const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
    if (!token) {
      console.warn('Mapbox token not configured')
      return
    }

    mapboxgl.accessToken = token

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [-74.5, 40],
      zoom: 9,
    })

    // Add navigation controls
    map.current.addControl(new mapboxgl.NavigationControl(), 'top-right')
    const geolocateControl = new mapboxgl.GeolocateControl({
      positionOptions: {
        enableHighAccuracy: true
      },
      trackUserLocation: true
    })
    geolocateControl.on('geolocate', (event) => {
      setUserLocation([event.coords.longitude, event.coords.latitude])
    })
    map.current.addControl(geolocateControl, 'top-right')

    return () => {
      if (map.current) {
        map.current.remove()
      }
    }
  }, [])

  // Add markers for locations
  useEffect(() => {
    if (!map.current || !locations.length) return

    // Clear existing markers
    const markers = document.querySelectorAll('[data-aid-marker]')
    markers.forEach(marker => marker.remove())

    const currentMap = map.current

    locations.forEach(location => {
      const el = document.createElement('div')
      el.className = 'w-8 h-8 bg-primary rounded-full flex items-center justify-center text-white cursor-pointer hover:scale-110 transition-transform'
      el.setAttribute('data-aid-marker', location.id)
      el.innerHTML = '<svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clip-rule="evenodd"/></svg>'

      el.addEventListener('click', () => {
        setSelectedLocation(location)
        if (onLocationSelect) {
          onLocationSelect(location)
        }
        if (map.current) {
          map.current.flyTo({
            center: [location.longitude, location.latitude],
            zoom: 15,
            duration: 2000
          })
        }
      })

      const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(`
        <div class="p-2">
          <h3 class="font-bold text-sm">${location.name}</h3>
          <p class="text-xs text-gray-600">${location.address}</p>
          ${location.verified ? '<p class="text-xs text-green-600 font-semibold">✓ Verified</p>' : ''}
        </div>
      `)

      new mapboxgl.Marker(el)
        .setLngLat([location.longitude, location.latitude])
        .setPopup(popup)
        .addTo(currentMap)
    })
  }, [locations, onLocationSelect])

  const handleGetDirections = () => {
    if (!selectedLocation || !userLocation) return
    
    const url = `https://www.google.com/maps/dir/?api=1&origin=${userLocation[1]},${userLocation[0]}&destination=${selectedLocation.latitude},${selectedLocation.longitude}`
    window.open(url, '_blank')
  }

  const handleSearch = async (query: string) => {
    if (!query.trim()) return
    setLoading(true)

    // This would typically call a backend geocoding service
    // For now, we'll just filter existing locations
    const results = locations.filter(loc =>
      loc.name.toLowerCase().includes(query.toLowerCase()) ||
      loc.address.toLowerCase().includes(query.toLowerCase())
    )

    if (results.length > 0) {
      const first = results[0]
      setSelectedLocation(first)
      if (map.current) {
        map.current.flyTo({
          center: [first.longitude, first.latitude],
          zoom: 14,
          duration: 2000
        })
      }
    }

    setLoading(false)
  }

  return (
    <div className="w-full space-y-4">
      <div className="flex gap-2">
        <Input
          placeholder={t('search_location')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSearch(searchQuery)}
        />
        <Button 
          onClick={() => handleSearch(searchQuery)}
          disabled={loading}
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : t('search_location')}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-lg overflow-hidden border border-border h-96 lg:h-[600px]">
          <div ref={mapContainer} className="w-full h-full" />
        </div>

        {selectedLocation && (
          <Card className="p-4 space-y-4">
            <div>
              <h3 className="font-bold text-lg">{selectedLocation.name}</h3>
              {selectedLocation.verified && (
                <div className="flex items-center gap-2 mt-1 text-sm text-green-600">
                  <AlertCircle className="w-4 h-4" />
                  {t('verified_location')}
                </div>
              )}
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 mt-1 flex-shrink-0 text-primary" />
                <div>
                  <p className="font-semibold">{t('contact_info')}</p>
                  <p className="text-gray-600">{selectedLocation.address}</p>
                </div>
              </div>

              {selectedLocation.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 flex-shrink-0 text-primary" />
                  <a href={`tel:${selectedLocation.phone}`} className="text-primary hover:underline">
                    {selectedLocation.phone}
                  </a>
                </div>
              )}

              {selectedLocation.hours && (
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 mt-1 flex-shrink-0 text-primary" />
                  <div>
                    <p className="font-semibold">{t('opening_hours')}</p>
                    <p className="text-gray-600">{selectedLocation.hours}</p>
                  </div>
                </div>
              )}

              {selectedLocation.services.length > 0 && (
                <div>
                  <p className="font-semibold mb-2">{t('services')}</p>
                  <div className="flex flex-wrap gap-1">
                    {selectedLocation.services.map((service, idx) => (
                      <span key={idx} className="text-xs bg-secondary text-secondary-foreground px-2 py-1 rounded">
                        {service}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {selectedLocation.distance && (
              <div className="pt-2 border-t text-sm">
                {t('distance')}<TranslatedText messageKey="ui_text.text_ceca32e90472" />{selectedLocation.distance.toFixed(1)}<TranslatedText messageKey="ui_text.text_f50a8a12533c" /></div>
            )}

            <Button onClick={handleGetDirections} className="w-full" disabled={!userLocation}>
              {t('get_directions')}
            </Button>
          </Card>
        )}
      </div>

      <div className="text-xs text-muted-foreground">
        <p>{t('no_results')}</p>
      </div>
    </div>
  )
}
