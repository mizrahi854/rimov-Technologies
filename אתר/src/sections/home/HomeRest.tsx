import { useEffect } from 'react'
import { SelectedWork } from './SelectedWork'
import { ServicesAccordion } from './ServicesAccordion'
import { RobotConnected } from './RobotConnected'
import { CustomSystems } from './CustomSystems'
import { ProcessTimeline } from './ProcessTimeline'
import { AboutBadge } from './AboutBadge'
import { ClientStories } from './ClientStories'
import { Plans } from './Plans'
import { LiquidFilter } from '../../components/LiquidCta'
import { FaqGlass } from './FaqGlass'
import '../../styles/home.css'
import '../../styles/glass.css'
import '../../styles/home-v2.css'
import '../../styles/process-about.css'
import '../../styles/home-shots.css'
import '../../styles/home-final.css'

/** Everything under the hero: its own chunk (code and CSS), so the first screen never waits for it. */
export default function HomeRest() {
  // the navbar, the scroll effects and hash links need the sections to exist
  useEffect(() => { dispatchEvent(new Event('rimov:home-ready')) }, [])
  return (
    <>
      <LiquidFilter />
      <SelectedWork />
      <ServicesAccordion />
      <RobotConnected />
      <CustomSystems />
      <ProcessTimeline />
      <AboutBadge />
      <ClientStories />
      <Plans />
      <FaqGlass />
    </>
  )
}
