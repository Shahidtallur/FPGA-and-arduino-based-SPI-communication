import { ArrowRight, Cable, Cpu, Microchip, Radio, ShieldCheck, Zap } from 'lucide-react';
import type { BoardVariant, NavPage } from '../types/lab';

interface HomePageProps {
  onNavigate: (page: NavPage) => void;
  boardVariant: BoardVariant;
}

export function HomePage({ onNavigate, boardVariant }: HomePageProps) {
  const dashboards = [
    {
      id: 'fpga-explorer' as NavPage,
      badge: 'Dashboard 1',
      title: 'FPGA Artix-7 3D Explorer',
      subtitle: `Standalone Digilent ${boardVariant} Inspection`,
      desc: 'Inspect all 19 onboard FPGA components in 3D, learn LUTs, flip-flops, bitstreams, and explore the 8-module SPI Master RTL architecture.',
      icon: Cpu,
      accent: 'from-emerald-500/20 to-cyan-500/20 border-emerald-400/40 text-emerald-300',
    },
    {
      id: 'arduino-explorer' as NavPage,
      badge: 'Dashboard 2',
      title: 'Arduino Uno R3 3D Explorer',
      subtitle: 'Standalone Microcontroller & Pinout Lab',
      desc: 'Explore the ATmega328P, D10–D13 SPI slave pins, A4/A5 I2C bus, ADC channels, PWM pins, and electrical CMOS thresholds.',
      icon: Microchip,
      accent: 'from-cyan-500/20 to-blue-500/20 border-cyan-400/40 text-cyan-300',
    },
    {
      id: 'spi-simulator' as NavPage,
      badge: 'Dashboard 3',
      title: 'Complete SPI Project Simulator',
      subtitle: 'Full Multi-Sensor Virtual Engineering Environment',
      desc: 'Combine Nexys A7 + Arduino 1 & 2 + Tri-State Level Translators + Sensors with manual data entry, priority arbitration, CRC-8 fault injection & adaptive clock scaling.',
      icon: Radio,
      accent: 'from-blue-500/20 to-purple-500/20 border-blue-400/40 text-blue-300',
    },
  ];

  return (
    <div className="max-w-[1600px] mx-auto px-4 py-8 space-y-8">
      {/* Hero Banner */}
      <section className="lab-panel rounded-2xl p-6 md:p-10 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/10 via-transparent to-blue-600/10 pointer-events-none" />
        <div className="relative z-10 max-w-4xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-xs font-mono">
            <ShieldCheck className="w-4 h-4" />
            SOFTWARE-ONLY VIRTUAL HARDWARE &amp; SPI SIMULATION LABORATORY
          </div>
          <h2 className="text-2xl md:text-4xl font-display font-bold text-white tracking-tight">
            Design and Performance Evaluation of an Adaptive, Error-Resilient SPI Communication System for Multi-Sensor Monitoring Applications
          </h2>
          <p className="text-slate-300 text-sm md:text-base leading-relaxed">
            An interactive ECE engineering laboratory combining 3D semiconductor hardware models, official Digilent Nexys A7 XDC constraints, Python SPI Mode 0 protocol simulation, deterministic priority arbitration, CRC-8 error injection &amp; recovery, adaptive frequency scaling, and SQLite telemetry analytics.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={() => onNavigate('spi-simulator')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition cursor-pointer"
            >
              Launch SPI Project Simulator
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate('connection-diagram')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/30 text-cyan-200 font-medium text-sm transition cursor-pointer"
            >
              <Cable className="w-4 h-4" />
              Inspect Pin Mapping &amp; XDC Verification
            </button>
          </div>
        </div>
      </section>

      {/* Three Independent Hardware Dashboards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-display font-bold text-white">Three Dedicated 3D Hardware Dashboards</h3>
            <p className="text-xs text-slate-400">
              Each hardware platform has its own independent 3D laboratory view before combining in Dashboard 3.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {dashboards.map((d) => {
            const Icon = d.icon;
            return (
              <div
                key={d.id}
                className="lab-panel rounded-xl p-6 flex flex-col justify-between hover:border-cyan-400/50 transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className={`px-2.5 py-1 rounded-md text-xs font-mono border bg-gradient-to-r ${d.accent}`}>
                      {d.badge}
                    </span>
                    <Icon className="w-5 h-5 text-cyan-300" />
                  </div>
                  <h4 className="text-lg font-display font-bold text-white">{d.title}</h4>
                  <p className="text-xs font-mono text-cyan-400">{d.subtitle}</p>
                  <p className="text-sm text-slate-300 leading-relaxed">{d.desc}</p>
                </div>
                <button
                  onClick={() => onNavigate(d.id)}
                  className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900/90 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-200 text-sm font-medium transition cursor-pointer"
                >
                  Open {d.badge}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Core Engineering Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            title: 'Master-Slave Integrity',
            text: 'Nexys A7 FPGA acts strictly as SPI Master generating SCLK and mutually exclusive active-low CS1/CS2; Arduino slaves never initiate SPI clocks.',
          },
          {
            title: '5V ↔ 3.3V Tri-State Safety',
            text: 'Separate tri-state level translators on Arduino 1 & 2 MISO (OE tied to !CS1 / !CS2) prevent 5V overvoltage on Artix-7 LVCMOS33 banks and eliminate MISO contention.',
          },
          {
            title: 'Deterministic Priority Queue',
            text: 'Manual sensor submissions enter virtual mailboxes; FPGA arbitrates HIGH (3) > MEDIUM (2) > LOW (1) with FIFO tie-breaking before polling.',
          },
          {
            title: 'CRC-8 & Adaptive Clock',
            text: 'Real byte-level fault injection triggers CRC-8-CCITT rejection, automatic retransmission, recovery timing, and dynamic clock scaling (500 kHz – 4 MHz).',
          },
        ].map((item) => (
          <div key={item.title} className="lab-panel rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-cyan-300 text-sm font-semibold">
              <Zap className="w-4 h-4" />
              {item.title}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{item.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
