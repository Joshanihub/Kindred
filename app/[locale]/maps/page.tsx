'use client'

import { useTranslations } from 'next-intl'
import { AidMap } from '@/components/aid-map'
import { useState } from 'react'

// Mock data for aid locations
const mockLocations = [
  {
    id: '1',
    name: 'Central Hospital',
    type: 'hospital' as const,
    latitude: 40.7128,
    longitude: -74.0060,
    address: '123 Medical Ave, New York, NY',
    phone: '+1-555-0100',
    hours: '24/7',
    services: ['Emergency', 'Trauma', 'Surgery'],
    verified: true,
    distance: 2.5
  },
  {
    id: '2',
    name: 'Haven Shelter',
    type: 'shelter' as const,
    latitude: 40.7282,
    longitude: -73.7949,
    address: '456 Safety St, Queens, NY',
    phone: '+1-555-0101',
    hours: '6 PM - 8 AM',
    services: ['Beds', 'Meals', 'Shower'],
    verified: true,
    distance: 8.3
  },
  {
    id: '3',
    name: 'Water Distribution Center',
    type: 'water' as const,
    latitude: 40.6892,
    longitude: -74.0445,
    address: '789 Relief Rd, Brooklyn, NY',
    hours: '8 AM - 6 PM',
    services: ['Clean Water', 'Sanitation'],
    verified: true,
    distance: 5.1
  },
  {
    id: '4',
    name: 'Food Bank',
    type: 'food' as const,
    latitude: 40.7505,
    longitude: -73.9972,
    address: '321 Hope Blvd, Manhattan, NY',
    phone: '+1-555-0102',
    hours: '9 AM - 5 PM',
    services: ['Food Packages', 'Nutrition Counseling'],
    verified: true,
    distance: 3.2
  },
  {
    id: '5',
    name: 'Community Health Clinic',
    type: 'clinic' as const,
    latitude: 40.7549,
    longitude: -73.9840,
    address: '654 Care Way, Manhattan, NY',
    phone: '+1-555-0103',
    hours: '8 AM - 8 PM',
    services: ['Primary Care', 'Vaccines', 'Prescriptions'],
    verified: true,
    distance: 1.8
  },
]

export default function MapsPage() {
  const t = useTranslations('maps')
  const [selectedLocation, setSelectedLocation] = useState(null)

  return (
    <main className="min-h-screen bg-background py-8">
      <div className="container mx-auto px-4 space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold text-foreground">{t('title')}</h1>
          <p className="text-lg text-muted-foreground">{t('subtitle')}</p>
        </div>

        <div className="bg-card rounded-lg p-6 border border-border">
          <AidMap 
            locations={mockLocations}
            onLocationSelect={setSelectedLocation}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-card p-6 rounded-lg border border-border">
            <div className="text-sm font-semibold text-primary mb-2">{t('type_hospital')}</div>
            <p className="text-sm text-muted-foreground">Access emergency medical care at verified hospitals in your area</p>
          </div>
          <div className="bg-card p-6 rounded-lg border border-border">
            <div className="text-sm font-semibold text-primary mb-2">{t('type_shelter')}</div>
            <p className="text-sm text-muted-foreground">Find safe shelter and basic services during crises</p>
          </div>
          <div className="bg-card p-6 rounded-lg border border-border">
            <div className="text-sm font-semibold text-primary mb-2">{t('type_water')}</div>
            <p className="text-sm text-muted-foreground">Locate clean water and sanitation facilities</p>
          </div>
        </div>
      </div>
    </main>
  )
}
