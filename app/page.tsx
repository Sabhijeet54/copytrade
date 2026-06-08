'use client';

import Link from 'next/link';
import { ArrowRight, TrendingUp, Users, PieChart } from 'lucide-react';

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 border-b border-slate-700 bg-slate-900/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <div className="text-2xl font-bold text-white">
            <span className="bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
              CopyTrade
            </span>
          </div>
          <div className="flex gap-4">
            <Link
              href="/auth/login"
              className="px-6 py-2 text-slate-300 hover:text-white transition"
            >
              Login
            </Link>
            <Link
              href="/auth/signup"
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition font-medium"
            >
              Sign Up
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-32">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <h1 className="text-5xl sm:text-6xl font-bold text-white mb-6 leading-tight">
              Trade Like The <span className="bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">Pros</span>
            </h1>
            <p className="text-xl text-slate-300 mb-8">
              Follow experienced traders, copy their strategies, and grow your portfolio in the Indian stock market. No expertise needed.
            </p>
            <div className="flex gap-4">
              <Link
                href="/auth/signup"
                className="inline-flex items-center gap-2 px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition transform hover:scale-105"
              >
                Get Started
                <ArrowRight size={20} />
              </Link>
              <Link
                href="/auth/login"
                className="inline-flex items-center gap-2 px-8 py-3 border-2 border-slate-600 hover:border-slate-500 text-white rounded-lg font-semibold transition"
              >
                Sign In
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-6">
            <div className="p-6 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 transition">
              <TrendingUp className="w-12 h-12 text-green-400 mb-3" />
              <h3 className="text-white font-bold text-lg mb-2">Smart Signals</h3>
              <p className="text-slate-400 text-sm">Receive real-time trade signals from expert traders</p>
            </div>
            <div className="p-6 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 transition">
              <Users className="w-12 h-12 text-blue-400 mb-3" />
              <h3 className="text-white font-bold text-lg mb-2">Follow Experts</h3>
              <p className="text-slate-400 text-sm">Connect with proven traders and learn their strategies</p>
            </div>
            <div className="p-6 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 transition">
              <PieChart className="w-12 h-12 text-purple-400 mb-3" />
              <h3 className="text-white font-bold text-lg mb-2">Auto-Copy</h3>
              <p className="text-slate-400 text-sm">Automatically execute trades with one click</p>
            </div>
            <div className="p-6 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 transition">
              <TrendingUp className="w-12 h-12 text-orange-400 mb-3" />
              <h3 className="text-white font-bold text-lg mb-2">Track Returns</h3>
              <p className="text-slate-400 text-sm">Monitor your portfolio performance in real-time</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="bg-slate-800/50 py-20 border-t border-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-4xl font-bold text-white mb-16 text-center">Why Choose CopyTrade?</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                title: 'For Traders',
                features: [
                  'Create trade signals',
                  'Build a follower base',
                  'Earn from followers',
                  'Track performance',
                ],
              },
              {
                title: 'For Clients',
                features: [
                  'Follow expert traders',
                  'Auto-copy trades',
                  'Multiple brokers',
                  'Full control & transparency',
                ],
              },
              {
                title: 'For Everyone',
                features: [
                  '10+ broker support',
                  'Real-time signals',
                  'Secure & encrypted',
                  '24/7 trading updates',
                ],
              },
            ].map((group, idx) => (
              <div
                key={idx}
                className="p-8 rounded-xl bg-slate-800 border border-slate-700 hover:border-slate-600 transition"
              >
                <h3 className="text-2xl font-bold text-white mb-6">{group.title}</h3>
                <ul className="space-y-4">
                  {group.features.map((feature, i) => (
                    <li key={i} className="flex items-center gap-3 text-slate-300">
                      <span className="w-2 h-2 bg-blue-400 rounded-full"></span>
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="bg-gradient-to-r from-blue-600 to-cyan-600 rounded-2xl p-12 text-center">
          <h2 className="text-4xl font-bold text-white mb-4">Ready to Start Trading Smart?</h2>
          <p className="text-xl text-blue-100 mb-8">Join thousands of traders and investors today</p>
          <Link
            href="/auth/signup"
            className="inline-flex items-center gap-2 px-8 py-3 bg-white text-blue-600 rounded-lg font-semibold hover:bg-slate-100 transition"
          >
            Create Account Now
            <ArrowRight size={20} />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-700 py-8 mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-slate-400">
          <p>&copy; 2026 CopyTrade. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
