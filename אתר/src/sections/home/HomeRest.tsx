import { Lap } from '../../components/Lap'
import { useLayoutEffect, useEffect } from 'react'
import { scrollScenes } from './scrollScenes'
import { SelectedWork } from './SelectedWork'
import { ServicesAccordion } from './ServicesAccordion'
import { RobotConnected } from './RobotConnected'
import { CustomSystems } from './CustomSystems'
import { ProcessTimeline } from './ProcessTimeline'
import { AboutBadge } from './AboutBadge'
import { Reviews } from './Reviews'
import { Everyone } from '../sys3/Top'
import { Plans } from './Plans'
import { LiquidFilter } from '../../components/LiquidCta'
import { FaqGlass } from './FaqGlass'
import '../../styles/home.css'
import '../../styles/glass.css'
import '../../styles/home-v2.css'
import '../../styles/process-about.css'
import '../../styles/home-shots.css'
import '../../styles/home-final.css'
import '../../styles/sys3-top.css'

/** Everything under the hero: its own chunk (code and CSS), so the first screen never waits for it. */
export default function HomeRest() {
  // the navbar, the scroll effects and hash links need the sections to exist
  useEffect(() => { dispatchEvent(new Event('rimov:home-ready')) }, [])
  useLayoutEffect(() => scrollScenes(document.querySelector<HTMLElement>('.home')!), [])
  return (
    <>
      <LiquidFilter />
      <Lap><SelectedWork /></Lap>
      <Lap exit="iris" to="#050505"><ServicesAccordion /></Lap>
      <Lap exit="steps" to="#fff"><RobotConnected /></Lap>
      <Lap><CustomSystems /></Lap>
      <Lap exit="slant" to="#1d1e21"><div className="y"><Everyone /></div></Lap>
      {/* the orange line runs from the process into About, so these two stay one piece */}
      <Lap><ProcessTimeline /><AboutBadge /></Lap>
      <Lap><Plans /></Lap>
      {/* the reviews close the page; while there are none the questions do, so the curve into the footer belongs to both */}
      <Lap exit="arc" to="#0f0f0f"><FaqGlass /><Reviews /></Lap>
    </>
  )
}
