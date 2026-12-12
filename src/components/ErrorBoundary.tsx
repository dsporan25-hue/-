import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'অজানা সমস্যা হয়েছে',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'অ্যাপটি চালাতে একটি সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।';
      if (
        this.state.errorMessage.includes('Missing or insufficient permissions') ||
        this.state.errorMessage.includes('PERMISSION_DENIED')
      ) {
        friendly =
          'আপনার এই তথ্য দেখার বা পরিবর্তন করার অনুমতি নেই। খাতার অ্যাডমিনের সাথে যোগাযোগ করুন অথবা ফায়ারবেজ সিকিউরিটি রুলস যাচাই করুন।';
      }

      return (
        <div className="min-h-screen bg-[#F6F7F4] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#E4E7E2] rounded-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-xl bg-red-50 text-red-700 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#17201B]">
              দুঃখিত, একটি সমস্যা হয়েছে
            </h1>
            <p className="text-sm text-[#526058] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#156F4B] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#115A3C] active:scale-[0.98] transition-all cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              আবার চালু করুন
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
