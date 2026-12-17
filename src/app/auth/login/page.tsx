"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSmartLogin } from "@/hooks/use-auth";
import { usePublicSettings } from "@/hooks/use-settings";
import { PageLoader } from "@/components/common/page-loader";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const loginMutation = useSmartLogin();
  const { data: publicSettings } = usePublicSettings();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  // Clear browser autofill on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      const emailInput = document.getElementById('email') as HTMLInputElement;
      const passwordInput = document.getElementById('password') as HTMLInputElement;
      if (emailInput && emailInput.value) emailInput.value = '';
      if (passwordInput && passwordInput.value) passwordInput.value = '';
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  const adminLogoUrl = publicSettings?.site_logo_url || publicSettings?.logo_url || "";
  const adminTitle = publicSettings?.admin_title || publicSettings?.site_title || "Admin Login";
  const backgroundImage = publicSettings?.login_background_url || (publicSettings?.login_background_urls ? publicSettings.login_background_urls.split(",")[0] : "");

  const onSubmit = (data: LoginFormData) => {
    loginMutation.mutate(data, {
      onSuccess: () => {
        setIsRedirecting(true);
      },
    });
  };

  const showLoader = loginMutation.isPending || isRedirecting;
  const loaderText = isRedirecting ? "Preparing your dashboard..." : "Signing in...";

  return (
    <>
      <PageLoader open={showLoader} text={loaderText} />
      <div className="min-h-screen h-screen flex">
        {/* Left Side - Background Image (60%) */}
        <div className="hidden lg:flex lg:w-[60%] relative overflow-hidden">
          {backgroundImage ? (
            <img
              src={backgroundImage}
              alt="Background"
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#CD0B65] to-[#3B0A5E]" />
          )}
          {/* Overlay Content */}
          <div className="relative z-10 flex flex-col justify-center p-12 text-white">
            <h2 className="text-4xl font-bold mb-4">Welcome Back</h2>
            <p className="text-lg text-white/80 max-w-md">
              Sign in to access your admin dashboard and manage your application.
            </p>
          </div>
          {/* Dark Overlay for better text readability */}
          <div className="absolute inset-0 bg-black/20" />
        </div>

        {/* Right Side - Login Form (40%) */}
        <div className="w-full lg:w-[40%] bg-white flex items-center justify-center p-8">
          <div className="w-full max-w-md space-y-8">
            {/* Header */}
            <div className="space-y-2 text-center">
              {adminLogoUrl ? (
                <img
                  src={adminLogoUrl}
                  alt={adminTitle}
                  className="h-12 mx-auto object-contain mb-4"
                />
              ) : (
                <h1 className="text-3xl font-bold text-gray-900">{adminTitle}</h1>
              )}
              <p className="text-gray-500 text-sm">
                Enter your credentials to access the admin panel
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" autoComplete="off">
              {/* Email Field */}
              <div className="space-y-2">
                <Label htmlFor="email" className="text-gray-700 text-sm font-medium">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@example.com"
                  autoComplete="new-password"
                  className="bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:ring-indigo-500"
                  {...register("email")}
                />
                {errors.email && (
                  <p className="text-sm text-red-500">{errors.email.message}</p>
                )}
              </div>

              {/* Password Field */}
              <div className="space-y-2">
                <Label htmlFor="password" className="text-gray-700 text-sm font-medium">
                  Password
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    className="bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:ring-indigo-500 pr-10"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    className="absolute right-0 top-0 h-full px-3 text-gray-400 hover:text-gray-600 transition-colors"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-sm text-red-500">{errors.password.message}</p>
                )}
              </div>

              {/* Forgot Password Link */}
              <div className="text-right">
                <Link
                  href="/auth/forgot-password"
                  className="text-sm text-indigo-600 hover:text-indigo-500 transition-colors"
                >
                  Forgot password?
                </Link>
              </div>

              {/* Sign In Button */}
              <Button
                type="submit"
                className="w-full bg-indigo-600 text-white hover:bg-indigo-700 font-medium"
                isLoading={showLoader}
              >
                Sign In
              </Button>

              {/* Register Link */}
              <p className="text-sm text-center text-gray-500">
                Don&apos;t have an account?{" "}
                <Link
                  href="/auth/register"
                  className="text-indigo-600 hover:text-indigo-500 font-medium"
                >
                  Register
                </Link>
              </p>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
